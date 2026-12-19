import io
from pathlib import Path
import jwt
from PIL import Image, ImageDraw
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services import ocr_service, repository
from app.services.ocr_service import OcrExtractionResult, parse_payout_text

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


def _make_png_bytes() -> bytes:
    img = Image.new("RGB", (320, 180), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 300, 60], fill=(20, 33, 61))
    draw.rectangle([20, 80, 220, 120], fill=(32, 201, 151))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_parse_payout_text_english_and_hindi() -> None:
    en_text = """
    Zomato Partner Payout
    Date: 15/12/2026
    Orders: 14
    Total Earnings: ₹1,150.00
    Incentive: ₹150
    Rain Bonus: ₹50
    """
    res_en = parse_payout_text(en_text, avg_word_conf=0.92)
    assert res_en.platform_slug == "zomato"
    assert res_en.record_date == "2026-12-15"
    assert res_en.gross_paise == 115000
    assert res_en.incentives_paise == 15000
    assert res_en.bonuses_paise == 5000
    assert res_en.completed_orders == 14

    hi_text = """
    ज़ोमैटो पेआउट सारांश
    14/12/2026
    कुल कमाई ₹950
    प्रोत्साहन ₹100
    11 ऑर्डर
    """
    res_hi = parse_payout_text(hi_text, avg_word_conf=0.88)
    assert res_hi.platform_slug == "zomato"
    assert res_hi.record_date == "2026-12-14"
    assert res_hi.gross_paise == 95000
    assert res_hi.incentives_paise == 10000
    assert res_hi.completed_orders == 11


def test_ocr_upload_confirm_and_second_upload_flagged(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_ocr.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_earnings as earn_mod
    import app.api.routes_auth_profile as auth_mod

    monkeypatch.setattr(earn_mod, "repo", temp_repo)
    monkeypatch.setattr(auth_mod, "repo", temp_repo)

    class StubOcr:
        def extract_payout(self, image_bytes: bytes):
            fh = ocr_service.compute_file_hash(image_bytes)
            ih = ocr_service.compute_image_hash(Image.open(io.BytesIO(image_bytes)))
            return (
                OcrExtractionResult(
                    platform_slug="swiggy",
                    record_date="2026-12-15",
                    gross_paise=85000,
                    incentives_paise=10000,
                    bonuses_paise=0,
                    other_payout_paise=0,
                    completed_orders=10,
                    confidence={"gross_paise": 0.9, "platform_slug": 0.95},
                    tesseract_available=True,
                ),
                fh,
                ih,
            )

    monkeypatch.setattr(earn_mod, "ocr_provider", StubOcr())

    token = jwt.encode({"sub": "rider-ocr-1", "email": "ocr@example.com"}, TEST_SECRET, algorithm="HS256")
    client = TestClient(app)
    png_bytes = _make_png_bytes()

    # Reject non-image upload
    bad = client.post(
        "/api/earnings/ocr-upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert bad.status_code == 400

    # First upload succeeds and is not duplicate
    up1 = client.post(
        "/api/earnings/ocr-upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("payout.png", png_bytes, "image/png")},
    )
    assert up1.status_code == 200
    d1 = up1.json()
    assert d1["is_duplicate"] is False
    sid = d1["screenshot_id"]

    # Confirm with user correction (was_edited=True) and delete temp image
    conf = client.post(
        "/api/earnings/ocr-confirm",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "screenshot_id": sid,
            "platform_slug": "swiggy",
            "record_date": "2026-12-15",
            "gross_paise": 90000,
            "incentives_paise": 10000,
            "bonuses_paise": 0,
            "other_payout_paise": 0,
            "completed_orders": 11,
            "was_edited": True,
            "keep_image": False,
        },
    )
    assert conf.status_code == 201
    assert conf.json()["record"]["source"] == "edited"
    assert conf.json()["image_deleted"] is True

    # Second upload of the same screenshot is flagged as duplicate
    up2 = client.post(
        "/api/earnings/ocr-upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("payout.png", png_bytes, "image/png")},
    )
    assert up2.status_code == 200
    assert up2.json()["is_duplicate"] is True
    assert "file_hash" in up2.json()["duplicate_reasons"]

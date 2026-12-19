import io
from datetime import datetime
from pathlib import Path
import jwt
from PIL import Image
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services import ocr_service, repository
from app.services.ocr_service import OcrExtractionResult

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


@pytest.fixture(autouse=True)
def isolated_repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_e2e.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_auth_profile as m1
    import app.api.routes_onboarding as m2
    import app.api.routes_earnings as m3
    import app.api.routes_dashboard as m4
    import app.api.routes_order_check as m5
    import app.api.routes_reports as m6
    import app.api.routes_privacy as m7
    import app.services.assistant_service as m8

    for mod in (m1, m2, m3, m4, m5, m6, m7, m8):
        monkeypatch.setattr(mod, "repo", temp_repo)

    class StubOcr:
        def extract_payout(self, image_bytes: bytes):
            fh = ocr_service.compute_file_hash(image_bytes)
            ih = ocr_service.compute_image_hash(Image.open(io.BytesIO(image_bytes)))
            return (
                OcrExtractionResult(
                    platform_slug="zomato",
                    record_date=datetime.now().date().isoformat(),
                    gross_paise=90000,
                    incentives_paise=10000,
                    bonuses_paise=0,
                    other_payout_paise=0,
                    completed_orders=12,
                    confidence={"gross_paise": 0.9},
                    tesseract_available=True,
                ),
                fh,
                ih,
            )

    monkeypatch.setattr(m3, "ocr_provider", StubOcr())
    yield temp_repo


client = TestClient(app)


def test_full_end_to_end_journey_to_pdf_and_deletion() -> None:
    token = jwt.encode({"sub": "rider-e2e-1", "email": "e2e@kamaisetu.in"}, TEST_SECRET, algorithm="HS256")
    hdrs = {"Authorization": f"Bearer {token}"}
    today = datetime.now().date().isoformat()
    month = today[:7]

    # 1. Profile & Onboarding
    assert client.put(
        "/api/profile",
        headers=hdrs,
        json={"full_name": "Rohan", "city": "Indore", "preferred_language": "en"},
    ).status_code == 200
    assert client.put(
        "/api/vehicle",
        headers=hdrs,
        json={"vehicle_type": "petrol_bike", "petrol_mileage_km_per_l": 45.0, "language": "en"},
    ).status_code == 200

    # 2. Screenshot OCR Upload + Correction + Confirm
    buf = io.BytesIO()
    Image.new("RGB", (100, 100), color=(255, 255, 255)).save(buf, format="PNG")
    up = client.post(
        "/api/earnings/ocr-upload",
        headers=hdrs,
        files={"file": ("shot.png", buf.getvalue(), "image/png")},
    )
    assert up.status_code == 200
    sid = up.json()["screenshot_id"]
    conf = client.post(
        "/api/earnings/ocr-confirm",
        headers=hdrs,
        json={
            "screenshot_id": sid,
            "platform_slug": "zomato",
            "record_date": today,
            "gross_paise": 95000,
            "incentives_paise": 10000,
            "was_edited": True,
            "keep_image": False,
        },
    )
    assert conf.status_code == 201

    # 3. Expense & Work Session
    assert client.post(
        "/api/expenses",
        headers=hdrs,
        json={"expense_date": today, "category": "fuel", "amount_paise": 21000},
    ).status_code == 201
    assert client.post(
        "/api/sessions",
        headers=hdrs,
        json={"session_date": today, "online_minutes": 480, "active_minutes": 390, "work_km": 90},
    ).status_code == 201

    # 4. Dashboard
    dash = client.get("/api/dashboard?period=monthly", headers=hdrs).json()
    assert dash["summary"]["gross_paise"] == 95000
    assert dash["summary"]["operating_profit_paise"] == 68000

    # 5. Order Check
    oc = client.post(
        "/api/order-check/save",
        headers=hdrs,
        json={"platform_slug": "zomato", "payout_paise": 8500, "delivery_km": 4.0},
    )
    assert oc.status_code == 201

    # 6. Monthly PDF Report Download
    pdf = client.get(f"/api/reports/download?month={month}", headers=hdrs)
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF-")

    # 7. AI Assistant
    asst = client.post(
        "/api/assistant/ask",
        headers=hdrs,
        json={"question": "Aaj kitna asli profit hua?"},
    )
    assert asst.status_code == 200
    assert "₹680" in asst.json()["answer"]

    # 8. Data Export & Account Deletion
    exp = client.get("/api/account/export", headers=hdrs)
    assert exp.status_code == 200
    assert len(exp.json()["earnings"]) == 1

    dele = client.delete("/api/account", headers=hdrs)
    assert dele.status_code == 200
    assert dele.json()["deleted"] is True

    # Verify records are gone after deletion
    assert client.get("/api/earnings", headers=hdrs).json()["records"] == []

from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services import repository
from app.services.assistant_service import InMemoryRateLimiter

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


@pytest.fixture(autouse=True)
def isolated_repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_launch.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_earnings as earn_mod
    import app.api.routes_reports as rep_mod

    monkeypatch.setattr(earn_mod, "repo", temp_repo)
    monkeypatch.setattr(rep_mod, "repo", temp_repo)
    monkeypatch.setattr(earn_mod, "ocr_upload_limiter", InMemoryRateLimiter(max_requests=2, window_seconds=3600))
    monkeypatch.setattr(rep_mod, "pdf_rate_limiter", InMemoryRateLimiter(max_requests=2, window_seconds=3600))
    yield temp_repo


def _token(uid: str) -> str:
    return jwt.encode({"sub": uid, "email": f"{uid}@example.com"}, TEST_SECRET, algorithm="HS256")


client = TestClient(app)


def test_pdf_and_ocr_upload_rate_limits() -> None:
    hdrs = {"Authorization": f"Bearer {_token('rider-rate-1')}"}
    assert client.get("/api/reports/download?month=2026-12", headers=hdrs).status_code == 200
    assert client.get("/api/reports/download?month=2026-12", headers=hdrs).status_code == 200
    assert client.get("/api/reports/download?month=2026-12", headers=hdrs).status_code == 429

    # OCR upload rate limit (2 allowed, 3rd returns 429)
    fake_png = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
        b"\x00\x00\x03\x01\x01\x00\xc9\xfe\x92\xef\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    for _ in range(2):
        r = client.post(
            "/api/earnings/ocr-upload",
            headers=hdrs,
            files={"file": ("p.png", fake_png, "image/png")},
        )
        assert r.status_code == 200
    r3 = client.post(
        "/api/earnings/ocr-upload",
        headers=hdrs,
        files={"file": ("p.png", fake_png, "image/png")},
    )
    assert r3.status_code == 429

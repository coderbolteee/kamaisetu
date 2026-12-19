from datetime import datetime
from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services import repository
from app.services.pdf_service import EXACT_DISCLAIMER

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


@pytest.fixture(autouse=True)
def isolated_repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_reports.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_auth_profile as auth_mod
    import app.api.routes_dashboard as dash_mod
    import app.api.routes_reports as rep_mod

    monkeypatch.setattr(auth_mod, "repo", temp_repo)
    monkeypatch.setattr(dash_mod, "repo", temp_repo)
    monkeypatch.setattr(rep_mod, "repo", temp_repo)
    yield temp_repo


client = TestClient(app)


def test_monthly_pdf_matches_dashboard_and_saves_history() -> None:
    token = jwt.encode({"sub": "rider-rep-1", "email": "rep@example.com"}, TEST_SECRET, algorithm="HS256")
    hdrs = {"Authorization": f"Bearer {token}"}
    today = datetime.now().date().isoformat()
    month = today[:7]

    client.post(
        "/api/earnings",
        headers=hdrs,
        json={"platform_slug": "zomato", "record_date": today, "gross_paise": 95000, "incentives_paise": 10000},
    )
    client.post(
        "/api/expenses",
        headers=hdrs,
        json={"expense_date": today, "category": "fuel", "amount_paise": 21000},
    )

    dash = client.get("/api/dashboard?period=monthly", headers=hdrs).json()
    preview = client.get(f"/api/reports/preview?month={month}", headers=hdrs).json()

    assert preview["summary"]["gross_paise"] == dash["summary"]["gross_paise"]
    assert preview["summary"]["total_expenses_paise"] == dash["summary"]["total_expenses_paise"]
    assert preview["summary"]["operating_profit_paise"] == dash["summary"]["operating_profit_paise"]
    assert preview["disclaimer"] == EXACT_DISCLAIMER

    dl = client.get(f"/api/reports/download?month={month}", headers=hdrs)
    assert dl.status_code == 200
    assert dl.headers["content-type"] == "application/pdf"
    assert dl.content.startswith(b"%PDF-")
    assert len(dl.content) > 1000

    hist = client.get("/api/reports/history", headers=hdrs).json()["reports"]
    assert len(hist) == 1
    assert hist[0]["report_month"] == month

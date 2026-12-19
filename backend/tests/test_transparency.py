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
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_transp.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_auth_profile as m1
    import app.api.routes_dashboard as m2
    import app.api.routes_reports as m3

    for mod in (m1, m2, m3):
        monkeypatch.setattr(mod, "repo", temp_repo)
    yield temp_repo


client = TestClient(app)


def test_dashboard_explanations_weekly_and_csv_agree() -> None:
    token = jwt.encode({"sub": "rider-tr-1", "email": "tr@example.com"}, TEST_SECRET, algorithm="HS256")
    hdrs = {"Authorization": f"Bearer {token}"}
    today = datetime.now().date().isoformat()
    month = today[:7]

    client.post(
        "/api/earnings",
        headers=hdrs,
        json={"platform_slug": "zomato", "record_date": today, "gross_paise": 100000, "source": "ocr"},
    )
    client.post(
        "/api/expenses",
        headers=hdrs,
        json={"expense_date": today, "category": "fuel", "amount_paise": 20000},
    )

    dash_w = client.get("/api/dashboard?period=weekly", headers=hdrs).json()
    weekly = client.get("/api/reports/weekly", headers=hdrs).json()

    assert weekly["summary"]["gross_paise"] == dash_w["summary"]["gross_paise"]
    assert weekly["summary"]["total_expenses_paise"] == dash_w["summary"]["total_expenses_paise"]
    assert weekly["summary"]["operating_profit_paise"] == dash_w["summary"]["operating_profit_paise"]
    assert weekly["disclaimer"] == EXACT_DISCLAIMER

    # Explanations contain source labels & matching numbers
    assert dash_w["explanations"]["gross"]["source_label"] == "from screenshot (OCR)"
    assert "₹1,000" in dash_w["explanations"]["gross"]["formula"]
    assert dash_w["cost_breakdown"]["per_100_rupees"] == round(dash_w["summary"]["expense_pct"])
    assert "fuel_comparison_text" in dash_w["period_comparison"]

    # CSV export contains exact profit & disclaimer
    csv_resp = client.get(f"/api/reports/csv?month={month}", headers=hdrs)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    body = csv_resp.text
    assert "1000.00" in body
    assert EXACT_DISCLAIMER in body

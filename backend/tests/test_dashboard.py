from datetime import datetime
from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services import repository

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


@pytest.fixture(autouse=True)
def isolated_repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_dash.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_auth_profile as auth_mod
    import app.api.routes_dashboard as dash_mod
    monkeypatch.setattr(auth_mod, "repo", temp_repo)
    monkeypatch.setattr(dash_mod, "repo", temp_repo)
    yield temp_repo


def _token(uid: str = "rider-dash-1") -> str:
    return jwt.encode({"sub": uid, "email": f"{uid}@example.com"}, TEST_SECRET, algorithm="HS256")


client = TestClient(app)


def test_actual_fuel_not_double_counted_and_edit_updates_dashboard() -> None:
    hdrs = {"Authorization": f"Bearer {_token()}"}
    today = datetime.now().date().isoformat()

    # Add ₹1,000 earning
    e_resp = client.post(
        "/api/earnings",
        headers=hdrs,
        json={"platform_slug": "zomato", "record_date": today, "gross_paise": 100000},
    )
    assert e_resp.status_code == 201

    # Before actual fuel: energy_source is estimated
    d1 = client.get("/api/dashboard?period=daily", headers=hdrs).json()
    assert d1["summary"]["gross_paise"] == 100000
    assert d1["summary"]["energy_source"] == "estimated"

    # Add actual fuel ₹200 -> energy_source becomes "actual" and uses ₹200 only
    x_resp = client.post(
        "/api/expenses",
        headers=hdrs,
        json={"expense_date": today, "category": "fuel", "amount_paise": 20000},
    )
    assert x_resp.status_code == 201
    exp_id = x_resp.json()["record"]["id"]

    d2 = client.get("/api/dashboard?period=daily", headers=hdrs).json()
    assert d2["summary"]["energy_source"] == "actual"
    assert d2["summary"]["energy_paise"] == 20000
    # ₹1000 - ₹200 fuel - ₹50 maint - ₹10 data = ₹740
    assert d2["summary"]["operating_profit_paise"] == 74000

    # Edit fuel expense to ₹300 -> dashboard updates immediately
    upd = client.put(
        f"/api/expenses/{exp_id}",
        headers=hdrs,
        json={"expense_date": today, "category": "fuel", "amount_paise": 30000},
    )
    assert upd.status_code == 200
    d3 = client.get("/api/dashboard?period=daily", headers=hdrs).json()
    assert d3["summary"]["operating_profit_paise"] == 64000
    assert d3["daily_card"]["whatsapp_status"]["sent"] is False


def test_demo_load_60_days_and_clear_only_demo() -> None:
    hdrs = {"Authorization": f"Bearer {_token('rider-demo-1')}"}
    today = datetime.now().date().isoformat()

    # Real user record
    real = client.post(
        "/api/earnings",
        headers=hdrs,
        json={"platform_slug": "blinkit", "record_date": today, "gross_paise": 50000},
    )
    assert real.status_code == 201
    real_id = real.json()["record"]["id"]

    # Load 60 days of demo data
    load = client.post("/api/demo/load", headers=hdrs)
    assert load.status_code == 200
    assert load.json()["loaded_days"] == 60

    dash = client.get("/api/dashboard?period=monthly", headers=hdrs).json()
    assert dash["has_demo_data"] is True
    assert len(dash["chart_series"]) == 30

    # Clear demo data -> real record survives
    clr = client.delete("/api/demo/clear", headers=hdrs)
    assert clr.status_code == 200
    assert clr.json()["removed_records"] > 0

    earnings = client.get("/api/earnings", headers=hdrs).json()["records"]
    assert len(earnings) == 1
    assert earnings[0]["id"] == real_id

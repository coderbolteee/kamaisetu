from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.calc_engine import (
    EarningInput,
    VehicleConfig,
    compute_energy_cost_paise,
    compute_gross_paise,
    compute_period_profit,
)
from app.core.config import settings
from app.main import app
from app.services import repository

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


def test_prompt4_done_when_950_minus_210_50_10_gives_680() -> None:
    """₹950 gross with ₹210 fuel, ₹50 maintenance and ₹10 data gives ₹680."""
    vehicle = VehicleConfig(
        vehicle_type="petrol_bike",
        petrol_mileage_km_per_l=45.0,
        petrol_price_paise_per_l=10500,  # ₹105/L
        monthly_maintenance_paise=130000,  # ₹1,300 / 26 = ₹50/day
        monthly_mobile_data_paise=26000,   # ₹260 / 26 = ₹10/day
        working_days_per_month=26,
    )
    # 90 km / 45 km/l * ₹105 = 2L * ₹105 = ₹210 (21000 paise)
    summary = compute_period_profit(
        gross_paise=95000,
        work_km=90.0,
        online_hours=8.0,
        vehicle=vehicle,
        days_count=1,
    )
    assert summary.energy_paise == 21000
    assert summary.maintenance_paise == 5000
    assert summary.data_paise == 1000
    assert summary.total_expenses_paise == 27000
    assert summary.operating_profit_paise == 68000  # ₹680
    assert summary.net_hourly_paise == 8500       # ₹85/hr


def test_gross_does_not_double_count_incentives_or_bonuses() -> None:
    payouts = [
        EarningInput(gross_paise=60000, incentives_paise=10000, bonuses_paise=5000),
        EarningInput(gross_paise=35000, incentives_paise=5000, bonuses_paise=0),
    ]
    assert compute_gross_paise(payouts) == 95000


def test_ev_energy_cost_calculation() -> None:
    ev = VehicleConfig(
        vehicle_type="electric_scooter",
        ev_efficiency_km_per_kwh=30.0,
        electricity_price_paise_per_kwh=800,  # ₹8/kWh
    )
    # 60 km / 30 km/kWh * ₹8 = 2 * 800 = 1600 paise (₹16)
    assert compute_energy_cost_paise(60.0, ev) == 1600


def test_zero_online_hours_returns_none_net_hourly() -> None:
    vehicle = VehicleConfig()
    summary = compute_period_profit(
        gross_paise=50000,
        work_km=40.0,
        online_hours=0.0,
        vehicle=vehicle,
    )
    assert summary.net_hourly_paise is None


def test_waiting_opportunity_cost_is_separate_and_not_cash_expense() -> None:
    vehicle = VehicleConfig(
        monthly_maintenance_paise=130000,
        monthly_mobile_data_paise=26000,
        working_days_per_month=26,
    )
    summary = compute_period_profit(
        gross_paise=95000,
        work_km=90.0,
        online_hours=8.0,
        idle_hours=2.0,
        vehicle=vehicle,
    )
    assert summary.operating_profit_paise == 68000
    assert summary.waiting_opportunity_cost_paise == 2 * 8500


def test_vehicle_onboarding_api_persistence(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_onboarding.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_onboarding as onb_mod
    monkeypatch.setattr(onb_mod, "repo", temp_repo)

    token = jwt.encode(
        {"sub": "rider-onb-1", "email": "onb@example.com"},
        TEST_SECRET,
        algorithm="HS256",
    )
    client = TestClient(app)

    put_resp = client.put(
        "/api/vehicle",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "vehicle_type": "electric_scooter",
            "petrol_mileage_km_per_l": 45.0,
            "petrol_price_paise_per_l": 10600,
            "electricity_price_paise_per_kwh": 900,
            "ev_efficiency_km_per_kwh": 32.0,
            "daily_working_hours": 9.0,
            "daily_km": 85.0,
            "monthly_maintenance_paise": 80000,
            "monthly_mobile_data_paise": 26000,
            "working_days_per_month": 26,
            "min_desired_hourly_paise": 12000,
            "language": "hi",
        },
    )
    assert put_resp.status_code == 200
    assert put_resp.json()["vehicle"]["vehicle_type"] == "electric_scooter"

    get_resp = client.get("/api/vehicle", headers={"Authorization": f"Bearer {token}"})
    assert get_resp.status_code == 200
    data = get_resp.json()
    assert data["vehicle"]["ev_efficiency_km_per_kwh"] == 32.0
    assert data["language"] == "hi"
    assert data["onboarding_completed"] is True
    assert data["fuel_status"]["source"] == "manual"

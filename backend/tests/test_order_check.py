from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.calc_engine import VehicleConfig, evaluate_order
from app.core.config import settings
from app.main import app
from app.services import repository

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


def _veh() -> VehicleConfig:
    return VehicleConfig(
        vehicle_type="petrol_bike",
        petrol_mileage_km_per_l=50.0,
        petrol_price_paise_per_l=10000,  # ₹100/L -> ₹2/km
        monthly_maintenance_paise=0,
        working_days_per_month=26,
        daily_km=50.0,
        min_desired_hourly_paise=10000,  # ₹100/hr target
    )


def test_order_check_green() -> None:
    # 5 km * ₹2/km = ₹10 cost; ₹80 payout -> ₹70 profit in 30 min = ₹140/hr >= ₹100/hr
    res = evaluate_order(
        payout_paise=8000,
        pickup_km=1.0,
        delivery_km=3.0,
        return_km=1.0,
        delivery_minutes=20,
        return_minutes=10,
        extra_cost_paise=0,
        vehicle=_veh(),
    )
    assert res.total_km == 5.0
    assert res.operating_cost_paise == 1000
    assert res.profit_paise == 7000
    assert res.hourly_profit_paise == 14000
    assert res.verdict == "green"


def test_order_check_yellow_below_hourly_target() -> None:
    # 5 km -> ₹10 cost; ₹40 payout -> ₹30 profit in 30 min = ₹60/hr < ₹100/hr
    res = evaluate_order(
        payout_paise=4000,
        pickup_km=1.0,
        delivery_km=3.0,
        return_km=1.0,
        delivery_minutes=20,
        return_minutes=10,
        extra_cost_paise=0,
        vehicle=_veh(),
    )
    assert res.profit_paise == 3000
    assert res.hourly_profit_paise == 6000
    assert res.verdict == "yellow"


def test_order_check_red_loss_making() -> None:
    # 10 km -> ₹20 cost; ₹15 payout -> -₹5 loss
    res = evaluate_order(
        payout_paise=1500,
        pickup_km=2.0,
        delivery_km=6.0,
        return_km=2.0,
        delivery_minutes=25,
        return_minutes=5,
        extra_cost_paise=0,
        vehicle=_veh(),
    )
    assert res.profit_paise == -500
    assert res.verdict == "red"


def test_order_check_zero_profit_is_red() -> None:
    # 5 km -> ₹10 cost; ₹10 payout -> ₹0 profit -> red
    res = evaluate_order(
        payout_paise=1000,
        pickup_km=1.0,
        delivery_km=3.0,
        return_km=1.0,
        delivery_minutes=15,
        return_minutes=5,
        extra_cost_paise=0,
        vehicle=_veh(),
    )
    assert res.profit_paise == 0
    assert res.verdict == "red"


def test_order_check_zero_duration() -> None:
    res = evaluate_order(
        payout_paise=5000,
        pickup_km=1.0,
        delivery_km=3.0,
        return_km=1.0,
        delivery_minutes=0,
        return_minutes=0,
        extra_cost_paise=0,
        vehicle=_veh(),
    )
    assert res.profit_paise == 4000
    assert res.hourly_profit_paise is None
    assert res.verdict == "yellow"


def test_order_check_api_save_and_history(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_order_check.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_order_check as oc_mod
    monkeypatch.setattr(oc_mod, "repo", temp_repo)

    token = jwt.encode({"sub": "rider-oc-1", "email": "oc@example.com"}, TEST_SECRET, algorithm="HS256")
    client = TestClient(app)

    save_resp = client.post(
        "/api/order-check/save",
        headers={"Authorization": f"Bearer {token}"},
        json={"platform_slug": "zomato", "payout_paise": 8500, "delivery_km": 4.0},
    )
    assert save_resp.status_code == 201
    hist = client.get("/api/order-check/history", headers={"Authorization": f"Bearer {token}"})
    assert hist.status_code == 200
    assert len(hist.json()["records"]) == 1

from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.calc_engine import VehicleConfig, analyze_shift_leaks
from app.core.config import settings
from app.main import app
from app.services import repository

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


def test_leak_detector_matches_hand_calculations() -> None:
    """
    Sample day:
    - Online: 9h (540 min), Active: 6.5h (390 min) -> Idle = 150 min (27.8%)
    - Restaurant wait: 100 min + Dark-store wait: 50 min = 150 min unpaid waiting (27.8%)
    - Empty return: 36.45 km at 45 km/L and ₹105/L -> 0.81 L * ₹105 = ₹85.05 (8505 paise)
    - Historical net hourly: ₹100/hr -> Opportunity cost for 2.5h idle = ₹250 (25000 paise)
    """
    veh = VehicleConfig(
        vehicle_type="petrol_bike",
        petrol_mileage_km_per_l=45.0,
        petrol_price_paise_per_l=10500,
        min_desired_hourly_paise=10000,
    )
    res = analyze_shift_leaks(
        online_minutes=540,
        active_minutes=390,
        restaurant_wait_minutes=100,
        dark_store_wait_minutes=50,
        travel_without_order_minutes=0,
        work_km=95.0,
        empty_return_km=36.45,
        vehicle=veh,
        historical_net_hourly_paise=10000,
    )
    assert res.idle_minutes == 150
    assert res.unpaid_waiting_minutes == 150
    assert res.active_pct == 72.2
    assert res.idle_pct == 27.8
    assert res.waiting_pct == 27.8
    assert res.dead_mile_fuel_cost_paise == 8505
    assert res.opportunity_cost_paise == 25000
    assert res.hourly_rate_source == "historical"
    assert any("9 hours" in i and "6.5 hours" in i for i in res.insights)
    assert any("₹85" in i for i in res.insights)
    assert any("27.8%" in i for i in res.insights)


def test_leak_detector_rejects_parts_exceeding_online(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_leaks.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_leaks as leaks_mod
    monkeypatch.setattr(leaks_mod, "repo", temp_repo)

    token = jwt.encode({"sub": "rider-leak-1", "email": "leak@example.com"}, TEST_SECRET, algorithm="HS256")
    client = TestClient(app)

    bad = client.post(
        "/api/leaks/analyze",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "online_minutes": 300,
            "active_minutes": 250,
            "restaurant_wait_minutes": 100,
            "work_km": 40,
            "empty_return_km": 10,
        },
    )
    assert bad.status_code == 422

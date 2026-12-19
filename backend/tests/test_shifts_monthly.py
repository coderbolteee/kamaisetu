from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.calc_engine import (
    resolve_daily_distance,
    shift_ist_date,
    validate_odometer_pair,
)
from app.core.config import settings
from app.main import app
from app.services import repository

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


@pytest.fixture(autouse=True)
def isolated_repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_shifts.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_dashboard as dash_mod
    import app.api.routes_shifts as sh_mod

    monkeypatch.setattr(dash_mod, "repo", temp_repo)
    monkeypatch.setattr(sh_mod, "repo", temp_repo)
    yield temp_repo


def _token(uid: str = "rider-shift-1") -> str:
    return jwt.encode({"sub": uid, "email": f"{uid}@example.com"}, TEST_SECRET, algorithm="HS256")


client = TestClient(app)


def test_ist_month_boundaries_and_midnight_shifts() -> None:
    # 2026-11-30T18:45:00Z is 2026-12-01 00:15 IST
    assert shift_ist_date("2026-11-30T18:45:00+00:00") == "2026-12-01"
    # 2026-11-30T18:15:00Z is 2026-11-30 23:45 IST
    assert shift_ist_date("2026-11-30T18:15:00+00:00") == "2026-11-30"

    hdrs = {"Authorization": f"Bearer {_token('rider-midnight')}" }
    start = client.post(
        "/api/shifts/start",
        headers=hdrs,
        json={"start_time_ist": "2026-12-10T22:30:00+05:30", "odometer_start": 10000},
    )
    assert start.status_code == 201

    end = client.post(
        "/api/shifts/end",
        headers=hdrs,
        json={"end_time_ist": "2026-12-11T01:30:00+05:30", "odometer_end": 10042},
    )
    assert end.status_code == 201
    session = end.json()["session"]
    # Belongs to the IST day it started (Dec 10), even though it ended Dec 11
    assert session["session_date"] == "2026-12-10"
    assert session["online_minutes"] == 180
    assert session["work_km"] == 42.0
    assert session["distance_source"] == "measured"


def test_distance_source_order() -> None:
    # 1. Odometer -> measured
    assert resolve_daily_distance(
        odometer_start=1000, odometer_end=1085, fuel_litres=2.0, petrol_mileage_km_per_l=45.0, online_hours=8.0
    ) == (85.0, "measured")

    # 2. Fuel litres * mileage -> from_fuel
    assert resolve_daily_distance(
        odometer_start=None, odometer_end=None, fuel_litres=2.0, petrol_mileage_km_per_l=45.0, online_hours=8.0
    ) == (90.0, "from_fuel")

    # 3. Hours * avg_speed -> estimated
    assert resolve_daily_distance(
        odometer_start=None, odometer_end=None, fuel_litres=None, petrol_mileage_km_per_l=45.0, online_hours=8.0, avg_speed_kmh=11.0
    ) == (88.0, "estimated")

    # 4. Default -> estimated
    assert resolve_daily_distance(
        odometer_start=None, odometer_end=None, fuel_litres=None, petrol_mileage_km_per_l=45.0, online_hours=0.0, default_daily_km=70.0
    ) == (70.0, "estimated")


def test_implausible_odometer_rejected() -> None:
    ok_low, msg_low, _ = validate_odometer_pair(5000, 4990)
    assert ok_low is False and msg_low is not None

    ok_high, msg_high, _ = validate_odometer_pair(5000, 5450)
    assert ok_high is False and msg_high is not None

    hdrs = {"Authorization": f"Bearer {_token('rider-odo')}" }
    client.post("/api/shifts/start", headers=hdrs, json={"start_time_ist": "2026-12-10T09:00:00+05:30", "odometer_start": 5000})
    bad = client.post("/api/shifts/end", headers=hdrs, json={"end_time_ist": "2026-12-10T17:00:00+05:30", "odometer_end": 5450})
    assert bad.status_code == 422


def test_monthly_auto_update_threshold_and_confirmation() -> None:
    hdrs = {"Authorization": f"Bearer {_token('rider-monthly')}" }

    # 5 days (< 7) -> cannot suggest update
    for day in range(1, 6):
        d = f"2026-12-{day:02d}"
        client.post("/api/shifts/start", headers=hdrs, json={"start_time_ist": f"{d}T09:00:00+05:30", "odometer_start": 1000})
        client.post("/api/shifts/end", headers=hdrs, json={"end_time_ist": f"{d}T16:00:00+05:30", "odometer_end": 1070})

    low = client.get("/api/shifts/monthly-suggestion?month=2026-12", headers=hdrs).json()
    assert low["days_worked"] == 5
    assert low["can_suggest_update"] is False

    # Add 5 more days -> total 10 days (>= 7)
    for day in range(6, 11):
        d = f"2026-12-{day:02d}"
        client.post("/api/shifts/start", headers=hdrs, json={"start_time_ist": f"{d}T09:00:00+05:30", "odometer_start": 1000})
        client.post("/api/shifts/end", headers=hdrs, json={"end_time_ist": f"{d}T16:00:00+05:30", "odometer_end": 1070})

    ready = client.get("/api/shifts/monthly-suggestion?month=2026-12", headers=hdrs).json()
    assert ready["days_worked"] == 10
    assert ready["avg_hours_per_day"] == 7.0
    assert ready["avg_km_per_day"] == 70.0
    assert ready["can_suggest_update"] is True

    # Rejecting leaves settings untouched
    rej = client.post("/api/shifts/monthly-suggestion/respond", headers=hdrs, json={"month": "2026-12", "accept": False}).json()
    assert rej["updated"] is False
    assert rej["vehicle"]["working_days_per_month"] == 26  # default unchanged

    # Accepting updates settings and creates snapshot
    acc = client.post("/api/shifts/monthly-suggestion/respond", headers=hdrs, json={"month": "2026-12", "accept": True}).json()
    assert acc["updated"] is True
    assert acc["vehicle"]["daily_working_hours"] == 7.0
    assert acc["vehicle"]["working_days_per_month"] == 10

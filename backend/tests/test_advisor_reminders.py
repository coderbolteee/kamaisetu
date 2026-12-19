from datetime import datetime, timedelta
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
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_advisor.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_advisor as m1
    import app.api.routes_order_check as m2

    for mod in (m1, m2):
        monkeypatch.setattr(mod, "repo", temp_repo)
    yield temp_repo


def _token(uid: str) -> str:
    return jwt.encode({"sub": uid, "email": f"{uid}@example.com"}, TEST_SECRET, algorithm="HS256")


client = TestClient(app)


def test_advisor_silent_below_14_days_and_active_at_14_days() -> None:
    hdrs = {"Authorization": f"Bearer {_token('rider-adv-1')}"}

    # 5 days -> advisor_ready must be False ("Thoda aur data chahiye")
    for i in range(5):
        d = (datetime.now().date() - timedelta(days=i)).isoformat()
        repository.repo.create_earning(
            "rider-adv-1",
            {"platform_slug": "zomato", "record_date": d, "gross_paise": 90000},
        )
        repository.repo.create_session(
            "rider-adv-1",
            {
                "session_date": d,
                "online_minutes": 480,
                "active_minutes": 400,
                "start_time_ist": f"{d}T18:00:00+05:30",
            },
        )

    low = client.get("/api/advisor/summary", headers=hdrs).json()
    assert low["advisor_ready"] is False
    assert "Thoda aur data chahiye" in low["advisor_message"]

    # Add 9 more days -> 14 days total with >=3 evening shifts
    for i in range(5, 14):
        d = (datetime.now().date() - timedelta(days=i)).isoformat()
        repository.repo.create_earning(
            "rider-adv-1",
            {"platform_slug": "zomato", "record_date": d, "gross_paise": 96000},
        )
        repository.repo.create_session(
            "rider-adv-1",
            {
                "session_date": d,
                "online_minutes": 480,
                "active_minutes": 400,
                "start_time_ist": f"{d}T18:00:00+05:30",
            },
        )

    ready = client.get("/api/advisor/summary", headers=hdrs).json()
    assert ready["advisor_ready"] is True
    assert ready["best_slot"] == "evening"
    assert ready["best_hourly_paise"] > 0


def test_order_check_outcome_and_accuracy() -> None:
    hdrs = {"Authorization": f"Bearer {_token('rider-acc-1')}"}
    oc = client.post(
        "/api/order-check/save",
        headers=hdrs,
        json={"platform_slug": "zomato", "payout_paise": 8000, "delivery_km": 4.0},
    ).json()
    oid = oc["record"]["id"]
    est_profit = oc["result"]["profit_paise"]

    upd = client.put(
        f"/api/order-check/{oid}/outcome",
        headers=hdrs,
        json={"took_order": True, "actual_profit_paise": est_profit},
    )
    assert upd.status_code == 200
    assert upd.json()["record"]["took_order"] == 1

    acc = client.get("/api/order-check/accuracy", headers=hdrs).json()
    assert acc["compared_count"] == 1
    assert acc["accuracy_pct"] == 100.0


def test_notification_permission_quiet_hours_and_daily_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "vapid_public_key", "pub-test")
    monkeypatch.setattr(settings, "vapid_private_key", "priv-test")
    hdrs = {"Authorization": f"Bearer {_token('rider-notif-1')}"}

    # Without permission -> not sent
    r0 = client.post("/api/notifications/send-reminder?now_hhmm=10:00", headers=hdrs).json()
    assert r0["sent"] is False

    # Enable + grant permission
    client.put(
        "/api/notifications/preferences",
        headers=hdrs,
        json={
            "enabled": True,
            "permission_granted": True,
            "reminder_time": "09:00",
            "quiet_start": "22:00",
            "quiet_end": "07:00",
        },
    )

    # Quiet hours (23:00) -> skipped
    rq = client.post("/api/notifications/send-reminder?now_hhmm=23:00", headers=hdrs).json()
    assert rq["sent"] is False

    # Allowed (10:00) -> 1st & 2nd succeed, 3rd blocked by daily limit of 2
    assert client.post("/api/notifications/send-reminder?now_hhmm=10:00", headers=hdrs).json()["sent"] is True
    assert client.post("/api/notifications/send-reminder?now_hhmm=14:00", headers=hdrs).json()["sent"] is True
    r3 = client.post("/api/notifications/send-reminder?now_hhmm=16:00", headers=hdrs).json()
    assert r3["sent"] is False
    assert "limit" in r3["reason"].lower()

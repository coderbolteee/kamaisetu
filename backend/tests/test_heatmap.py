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
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_heatmap.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_heatmap as hm_mod
    monkeypatch.setattr(hm_mod, "repo", temp_repo)
    yield temp_repo


def _token(uid: str) -> str:
    return jwt.encode({"sub": uid, "email": f"{uid}@example.com"}, TEST_SECRET, algorithm="HS256")


client = TestClient(app)


def test_simulated_heatmap_filters() -> None:
    r1 = client.get("/api/heatmap/zones?mode=simulated&platform=zomato&time_slot=evening")
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["mode"] == "simulated"
    assert len(d1["zones"]) == 5
    assert all(z["is_simulated"] is True for z in d1["zones"])

    r2 = client.get("/api/heatmap/zones?mode=simulated&platform=zomato&time_slot=afternoon")
    assert r2.json()["zones"][0]["avg_net_hourly_paise"] < d1["zones"][0]["avg_net_hourly_paise"]


def test_real_zone_privacy_threshold_and_consent_deletion() -> None:
    # Without consent, contribution is rejected
    t0 = _token("rider-0")
    no_consent = client.post(
        "/api/heatmap/contribute",
        headers={"Authorization": f"Bearer {t0}"},
        json={
            "zone_code": "IND-VN",
            "time_slot": "evening",
            "platform_slug": "zomato",
            "vehicle_type": "petrol_bike",
            "earnings_paise": 15000,
            "distance_km": 4.0,
            "fuel_cost_paise": 1000,
            "wait_minutes": 8,
            "net_hourly_paise": 12000,
            "contribution_date": "2026-12-16",
        },
    )
    assert no_consent.status_code == 403

    # Add 19 observations from 5 riders (below 20 obs threshold -> no real stats shown)
    for idx in range(19):
        uid = f"rider-{idx % 5}"
        tok = _token(uid)
        client.put("/api/heatmap/consent", headers={"Authorization": f"Bearer {tok}"}, json={"opt_in": True})
        res = client.post(
            "/api/heatmap/contribute",
            headers={"Authorization": f"Bearer {tok}"},
            json={
                "zone_code": "IND-VN",
                "time_slot": "evening",
                "platform_slug": "zomato",
                "vehicle_type": "petrol_bike",
                "earnings_paise": 16000,
                "distance_km": 4.0,
                "fuel_cost_paise": 1000,
                "wait_minutes": 8,
                "net_hourly_paise": 13000,
                "contribution_date": "2026-12-16",
            },
        )
        assert res.status_code == 201

    below = client.get("/api/heatmap/zones?mode=real").json()
    vn_below = next(z for z in below["zones"] if z["zone_code"] == "IND-VN")
    assert vn_below["real_stats_available"] is False
    assert vn_below["avg_net_hourly_paise"] is None

    # 20th observation crosses threshold -> real stats now visible
    tok4 = _token("rider-4")
    client.post(
        "/api/heatmap/contribute",
        headers={"Authorization": f"Bearer {tok4}"},
        json={
            "zone_code": "IND-VN",
            "time_slot": "evening",
            "platform_slug": "zomato",
            "vehicle_type": "petrol_bike",
            "earnings_paise": 16000,
            "distance_km": 4.0,
            "fuel_cost_paise": 1000,
            "wait_minutes": 8,
            "net_hourly_paise": 13000,
            "contribution_date": "2026-12-16",
        },
    )
    above = client.get("/api/heatmap/zones?mode=real").json()
    vn_above = next(z for z in above["zones"] if z["zone_code"] == "IND-VN")
    assert vn_above["real_stats_available"] is True
    assert vn_above["avg_net_hourly_paise"] == 13000

    # Withdraw and delete rider-4's contributions -> drops back below 20
    del_resp = client.delete("/api/heatmap/contributions", headers={"Authorization": f"Bearer {tok4}"})
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted_count"] == 4

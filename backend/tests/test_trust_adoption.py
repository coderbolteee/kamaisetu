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
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_trust.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_heatmap as hm_mod
    import app.api.routes_privacy as priv_mod
    import app.api.routes_trust as trust_mod
    from app.services.assistant_service import InMemoryRateLimiter

    monkeypatch.setattr(hm_mod, "repo", temp_repo)
    monkeypatch.setattr(priv_mod, "repo", temp_repo)
    monkeypatch.setattr(trust_mod, "repo", temp_repo)
    trust_mod.referral_rate_limiter = InMemoryRateLimiter(max_requests=5, window_seconds=3600)
    yield temp_repo


def _token(uid: str) -> str:
    return jwt.encode({"sub": uid, "email": f"{uid}@example.com"}, TEST_SECRET, algorithm="HS256")


client = TestClient(app)


def test_privacy_centre_toggles_and_heatmap_sync() -> None:
    hdrs = {"Authorization": f"Bearer {_token('rider-priv-1')}"}
    init_resp = client.get("/api/privacy/preferences", headers=hdrs)
    assert init_resp.status_code == 200
    assert init_resp.json()["analytics_opt_in"] is False
    assert init_resp.json()["heatmap_opt_in"] is False

    upd = client.put(
        "/api/privacy/preferences",
        headers=hdrs,
        json={"analytics_opt_in": True, "heatmap_opt_in": True, "voice_opt_in": False},
    )
    assert upd.status_code == 200
    data = upd.json()
    assert data["analytics_opt_in"] is True
    assert data["heatmap_opt_in"] is True
    assert data["voice_opt_in"] is False

    # Verify heatmap consent synced
    hm = client.get("/api/heatmap/consent", headers=hdrs)
    assert hm.status_code == 200
    assert hm.json()["opt_in"] is True


def test_referral_limits_one_per_account_and_no_self_referral() -> None:
    referrer_hdrs = {"Authorization": f"Bearer {_token('rider-ref-owner')}"}
    friend_hdrs = {"Authorization": f"Bearer {_token('rider-ref-friend')}"}

    me = client.get("/api/referrals/me", headers=referrer_hdrs).json()
    assert me["rewards_enabled"] is False
    assert me["friends_joined"] == 0
    code = me["code"]
    assert code.startswith("KS-")

    # Self-referral rejected
    self_redeem = client.post("/api/referrals/redeem", headers=referrer_hdrs, json={"code": code})
    assert self_redeem.status_code == 400

    # Friend redeems once -> succeeds
    ok_redeem = client.post("/api/referrals/redeem", headers=friend_hdrs, json={"code": code})
    assert ok_redeem.status_code == 200
    assert ok_redeem.json()["redeemed"] is True

    # Second redemption on same account -> rejected
    dup_redeem = client.post("/api/referrals/redeem", headers=friend_hdrs, json={"code": code})
    assert dup_redeem.status_code == 400

    # Referrer sees 1 friend joined
    me_after = client.get("/api/referrals/me", headers=referrer_hdrs).json()
    assert me_after["friends_joined"] == 1


def test_sahayak_setup_leaves_no_helper_access_and_flyer_pdf_generates() -> None:
    rider_hdrs = {"Authorization": f"Bearer {_token('rider-sahayak-1')}"}

    # Must have rider's own consent
    no_consent = client.post(
        "/api/sahayak/setup",
        headers=rider_hdrs,
        json={"rider_consented": False},
    )
    assert no_consent.status_code == 400

    ok_setup = client.post(
        "/api/sahayak/setup",
        headers=rider_hdrs,
        json={
            "preferred_language": "hi",
            "vehicle_type": "petrol_scooter",
            "daily_km": 70.0,
            "working_days_per_month": 25,
            "min_desired_hourly_paise": 16000,
            "rider_consented": True,
        },
    )
    assert ok_setup.status_code == 200
    assert ok_setup.json()["helper_access_retained"] is False

    flyer = client.get("/api/sahayak/flyer.pdf")
    assert flyer.status_code == 200
    assert flyer.headers["content-type"] == "application/pdf"
    assert flyer.content.startswith(b"%PDF")
    assert len(flyer.content) > 1000

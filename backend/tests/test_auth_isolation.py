from pathlib import Path
import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services import repository

TEST_SECRET = "test-super-secret-jwt-key-for-kamaisetu-32chars"


@pytest.fixture(autouse=True)
def isolated_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(settings, "supabase_jwt_secret", TEST_SECRET)
    temp_repo = repository.LocalRepository(db_path=tmp_path / "test_kamaisetu.db")
    monkeypatch.setattr(repository, "repo", temp_repo)
    import app.api.routes_auth_profile as routes_mod
    monkeypatch.setattr(routes_mod, "repo", temp_repo)
    yield temp_repo


def _make_token(user_id: str, email: str, secret: str = TEST_SECRET) -> str:
    return jwt.encode({"sub": user_id, "email": email, "role": "authenticated"}, secret, algorithm="HS256")


client = TestClient(app)


def test_unauthenticated_requests_rejected() -> None:
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/earnings").status_code == 401


def test_invalid_token_rejected() -> None:
    bad_token = _make_token("user-a", "a@example.com", secret="wrong-secret")
    resp = client.get("/api/me", headers={"Authorization": f"Bearer {bad_token}"})
    assert resp.status_code == 401


def test_two_accounts_cannot_see_each_others_records() -> None:
    token_a = _make_token("11111111-1111-1111-1111-111111111111", "riderA@example.com")
    token_b = _make_token("22222222-2222-2222-2222-222222222222", "riderB@example.com")

    # Account A updates profile and creates an earnings record
    prof_a = client.put(
        "/api/profile",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"full_name": "Aarav", "city": "Indore", "preferred_language": "hi"},
    )
    assert prof_a.status_code == 200
    assert prof_a.json()["profile"]["full_name"] == "Aarav"

    create_a = client.post(
        "/api/earnings",
        headers={"Authorization": f"Bearer {token_a}"},
        json={
            "platform_slug": "zomato",
            "record_date": "2026-12-15",
            "gross_paise": 95000,
            "completed_orders": 12,
        },
    )
    assert create_a.status_code == 201
    record_a_id = create_a.json()["record"]["id"]

    # Account B cannot see Account A's records in list, get, or delete
    list_b = client.get("/api/earnings", headers={"Authorization": f"Bearer {token_b}"})
    assert list_b.status_code == 200
    assert list_b.json()["records"] == []

    get_b = client.get(f"/api/earnings/{record_a_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert get_b.status_code == 404

    del_b = client.delete(f"/api/earnings/{record_a_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert del_b.status_code == 404

    # Even if Account B tries to pass Account A's user_id in request body, backend uses JWT sub
    spoof_b = client.post(
        "/api/earnings",
        headers={"Authorization": f"Bearer {token_b}"},
        json={
            "user_id": "11111111-1111-1111-1111-111111111111",
            "platform_slug": "swiggy",
            "record_date": "2026-12-15",
            "gross_paise": 50000,
        },
    )
    assert spoof_b.status_code == 201
    assert spoof_b.json()["record"]["user_id"] == "22222222-2222-2222-2222-222222222222"


def test_seeded_platforms_present() -> None:
    resp = client.get("/api/platforms")
    assert resp.status_code == 200
    slugs = [p["slug"] for p in resp.json()["platforms"]]
    assert slugs == ["zomato", "swiggy", "blinkit", "zepto", "rapido", "independent"]

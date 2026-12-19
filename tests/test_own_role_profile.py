import json
from types import SimpleNamespace
import pytest
from fastapi import HTTPException
from api import auth_api as auth
from models.user import LoginRequest


def test_profile_returns_only_own_basic_fields():
    profile = {"_id": "staff1", "email": "person@example.com", "name": "Staff Member",
               "role_name": "Staff", "password": "never-return", "status": "Active", "avatar_url": ""}
    res = auth.current_profile(profile)
    data = json.loads(res.body)["user"]
    assert data["name"] == profile["name"]
    assert data["status"] == "Active"
    assert set(data) == {"name", "email", "role_name", "avatar_url", "status"}
    assert res.headers["cache-control"] == "no-store"


def test_inactive_account_cannot_sign_in(monkeypatch):
    user = {"_id": "inactive1", "role_name": "Admin", "password": "placeholder", "status": "Inactive"}
    monkeypatch.setattr(auth, "get_db", lambda: SimpleNamespace(users=SimpleNamespace(find_one=lambda _: user)))
    monkeypatch.setattr(auth, "verify_password", lambda *a: True)
    monkeypatch.setattr(auth, "record_login_history", lambda *a: None)
    with pytest.raises(HTTPException) as e:
        auth.login(LoginRequest(email="owner@example.com", password="right-pass"), None)
    assert e.value.status_code == 401

import json
from types import SimpleNamespace
from api import auth_api as auth


def test_google_ticket_requires_valid_signature_and_expires(monkeypatch):
    monkeypatch.setattr(auth.time, "time", lambda: 1000)
    ticket = auth._issue_google_ticket("customer-1")
    assert auth._google_ticket_user_id(ticket) == "customer-1"
    assert auth._google_ticket_user_id(ticket + "a") is None
    monkeypatch.setattr(auth.time, "time", lambda: 1091)
    assert auth._google_ticket_user_id(ticket) is None


def test_google_browser_exchange_customer_only_and_nostore(monkeypatch):
    user = {"_id": "customer-1", "role_name": "Customer", "status": "Active", "password": "test"}
    monkeypatch.setattr(auth, "get_db", lambda: SimpleNamespace(users=SimpleNamespace(find_one=lambda q: user)))
    req = SimpleNamespace(headers={"X-KC-Google-Session": "1"}, cookies={auth._GOOGLE_TICKET_COOKIE: auth._issue_google_ticket("customer-1")})
    res = auth.google_web_session(req)
    assert res.status_code == 200 and res.headers["cache-control"] == "no-store"
    assert "Max-Age=0" in res.headers["set-cookie"]
    assert "password" not in json.loads(res.body)["user"]
    user["role_name"] = "Admin"
    assert auth.google_web_session(req).status_code == 401


def test_google_callback_does_not_put_credentials_in_location(monkeypatch):
    import asyncio
    from starlette.requests import Request
    user = {"_id": "customer-1", "email": "customer@example.com", "role_name": "Customer", "status": "Active"}
    monkeypatch.setattr(auth, "GOOGLE_REDIRECT_URI", "https://shop.example/api/auth/google/callback")
    monkeypatch.setattr(auth, "get_db", lambda: SimpleNamespace(users=SimpleNamespace(find_one=lambda q: user)))
    monkeypatch.setattr(auth, "record_login_history", lambda *a: None)
    monkeypatch.setattr(auth, "_ensure_referral_code", lambda db, u: u)
    monkeypatch.setattr(auth.id_token, "verify_oauth2_token", lambda *a, **kw: {"email": user["email"], "email_verified": True})
    class Provider:
        def __init__(self, **kw): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *a): pass
        async def post(self, *a, **kw):
            return SimpleNamespace(raise_for_status=lambda: None, json=lambda: {"id_token": "demo"})
    monkeypatch.setattr(auth.httpx, "AsyncClient", Provider)
    req = Request({"type": "http", "method": "GET", "path": "/api/auth/google/callback", "headers": [(b"cookie", b"kc_google_state=web.test")]})
    res = asyncio.run(auth.google_callback(req, "sample-code", "web.test"))
    assert res.headers["location"] == "/login?google=ready"
    cookies = res.headers.getlist("set-cookie")
    assert any("kc_google_ticket=" in c and "HttpOnly" in c and "Secure" in c for c in cookies)

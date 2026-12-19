from types import SimpleNamespace
from fastapi.security import HTTPAuthorizationCredentials
from fastapi import HTTPException
import pytest
from api import auth_api as auth, security

def req(ticket="", origin="https://store.example"):
    return SimpleNamespace(cookies={auth._ADMIN_SETUP_COOKIE:ticket},headers={"origin":origin})

def test_admin_setup_requires_matching_google_ticket_and_keeps_old_admin(monkeypatch):
    monkeypatch.setenv("KC_ADMIN_ENROLL_EMAIL", "owner@example.com")
    monkeypatch.setattr(auth,"GOOGLE_REDIRECT_URI","https://store.example/api/auth/google/callback")
    assert not auth._admin_enrollment_email(req(auth._issue_admin_enrollment("other@example.com")))
    ticket=auth._issue_admin_enrollment("owner@example.com")
    assert auth._admin_enrollment_email(req(ticket)) == "owner@example.com"
    assert not auth._admin_enrollment_email(req(ticket+"x"))
    assert auth.complete_admin_setup(req(ticket,"https://other.example"),"a long test password","a long test password").status_code == 403
    assert not auth._admin_account_can_enroll({"role_name":"Admin", "status":"Active"})
    assert auth._admin_account_can_enroll({"role_name":"Customer","password":"existing"})
    assert auth._admin_account_can_enroll({"role_name":"Customer","status":"Active"})

def test_promotion_invalidates_old_access_token(monkeypatch):
    old={"_id":"user","status":"Active","role_name":"Customer"}
    token=security.create_access_token(old)
    new={**old,"role_name":"Admin","session_version":"new"}
    monkeypatch.setattr(security,"get_db",lambda:SimpleNamespace(users=SimpleNamespace(find_one=lambda _:new)))
    with pytest.raises(HTTPException) as exc:
        security.get_current_user(HTTPAuthorizationCredentials(scheme="Bearer",credentials=token))
    assert exc.value.status_code==401
    assert security.get_current_user(HTTPAuthorizationCredentials(scheme="Bearer",credentials=security.create_access_token(new)))["role_name"]=="Admin"

def test_new_admin_password_is_hashed(monkeypatch):
    target="owner@example.com"; pw="a private test password"
    monkeypatch.setenv("KC_ADMIN_ENROLL_EMAIL",target)
    monkeypatch.setattr(auth,"GOOGLE_REDIRECT_URI","https://store.example/api/auth/google/callback")
    captured=[]
    monkeypatch.setattr(auth,"get_db",lambda:SimpleNamespace(users=SimpleNamespace(find_one=lambda _:None,insert_one=captured.append)))
    request=req(auth._issue_admin_enrollment(target))
    r=auth.complete_admin_setup(request,pw,pw,csrf=auth._admin_setup_csrf(request))
    assert r.status_code==200
    assert captured[0]["role_name"]=="Admin"
    assert captured[0]["password"]!=pw and auth.verify_password(pw,captured[0]["password"])
    assert r.headers["cache-control"]=="no-store"


def test_existing_customer_needs_own_shop_password_and_csrf(monkeypatch):
    target="owner@example.com"; pw="a current long password"
    monkeypatch.setenv("KC_ADMIN_ENROLL_EMAIL",target)
    monkeypatch.setattr(auth,"GOOGLE_REDIRECT_URI","https://store.example/api/auth/google/callback")
    user={"_id":"customer","email":target,"role_name":"Customer","status":"Active","password":auth.hash_password(pw)}
    updates=[]
    def update(q,u):
        updates.append(u["$set"])
        return SimpleNamespace(modified_count=1)
    monkeypatch.setattr(auth,"get_db",lambda:SimpleNamespace(users=SimpleNamespace(find_one=lambda _:user,update_one=update)))
    request=req(auth._issue_admin_enrollment(target),"null")
    csrf=auth._admin_setup_csrf(request)
    assert auth.complete_admin_setup(request,"","",pw,"wrong").status_code==403
    assert auth.complete_admin_setup(request,"","","wrong",csrf).status_code==400
    assert not updates
    assert auth.complete_admin_setup(request,"","",pw,csrf).status_code==200
    assert updates[0]["password"]==user["password"]
    assert updates[0]["role_name"]=="Admin"
    assert updates[0]["session_version"]

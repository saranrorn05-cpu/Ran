from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from datetime import datetime, timedelta
from html import escape
from typing import Any
from urllib.parse import urlencode, urlsplit

import httpx
from fastapi import APIRouter, Depends, Form, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse
from google.auth.transport import requests
from google.oauth2 import id_token

from database.database import (
    generate_object_id,
    get_db,
    hash_password,
    is_legacy_password_hash,
    now_iso,
    serialize_doc,
    verify_password,
)
from models.user import ForgotPasswordRequest, LoginRequest, RegisterRequest, RegisterVerifyRequest, ResetPasswordRequest
from api.security import authenticated_user_response, get_current_user, require_admin
from config import AUTH_SECRET
from utils.email_service import mail_configured, send_auth_otp_email


router = APIRouter(prefix="/api/auth", tags=["auth"])

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI")
PASSWORD_RESET_EXPIRE_MINUTES = int(os.getenv("PASSWORD_RESET_EXPIRE_MINUTES", "60"))
AUTH_OTP_EXPIRE_MINUTES = int(os.getenv("AUTH_OTP_EXPIRE_MINUTES", "10"))
AUTH_OTP_MAX_ATTEMPTS = int(os.getenv("AUTH_OTP_MAX_ATTEMPTS", "5"))
REFERRAL_BONUS_POINTS = 10


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _new_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",", 1)[0].strip()
    return request.client.host if request.client else ""


def _reset_url(request: Request, token: str) -> str:
    base = str(request.base_url).rstrip("/")
    return f"{base}/login?reset_token={token}"


def _public_user(user: dict[str, Any]) -> dict[str, Any]:
    safe = serialize_doc(user)
    if safe:
        safe.pop("password", None)
    return safe or {}


def _normalize_referral_code(value: str | None) -> str:
    return "".join(ch for ch in str(value or "").strip().upper() if ch.isalnum())[:16]


def _generate_referral_code(db: Any) -> str:
    for _ in range(10):
        code = secrets.token_hex(4).upper()
        if not db.users.find_one({"referral_code": code}):
            return code
    return secrets.token_hex(6).upper()


def _ensure_referral_code(db: Any, user: dict[str, Any]) -> dict[str, Any]:
    if user.get("referral_code"):
        return user
    code = _generate_referral_code(db)
    db.users.update_one(
        {"_id": user["_id"]},
        {"$set": {"referral_code": code, "updated_at": now_iso()}},
    )
    updated = dict(user)
    updated["referral_code"] = code
    return updated


def _wallet_points_transaction(
    db: Any,
    user_id: str,
    points: int,
    description: str,
    *,
    related_user_id: str = "",
) -> None:
    db.wallet_transactions.insert_one({
        "_id": generate_object_id(),
        "user_id": user_id,
        "type": "referral_points",
        "amount": 0,
        "points": points,
        "description": description,
        "related_user_id": related_user_id,
        "created_at": now_iso(),
    })


def _notify_referral_points(db: Any, user_id: str, title: str, message: str) -> None:
    db.notifications.insert_one({
        "_id": generate_object_id(),
        "user_id": user_id,
        "type": "referral_points",
        "title": title,
        "message": message,
        "is_read": 0,
        "created_at": now_iso(),
    })


def _otp_response(
    message: str,
    extra: dict[str, Any] | None = None,
) -> dict[str, Any]:
    response: dict[str, Any] = {
        "success": True,
        "otp_required": True,
        "message": message,
    }
    if extra:
        response.update(extra)
    return response


def _store_auth_otp(
    request: Request,
    purpose: str,
    email: str,
    otp: str,
    user_id: str = "",
    payload: dict[str, Any] | None = None,
) -> None:
    db = get_db()
    now = now_iso()
    db.auth_otps.update_many(
        {"purpose": purpose, "email": email, "used_at": None},
        {"$set": {"used_at": now, "revoked_reason": "new_otp_requested"}},
    )
    db.auth_otps.insert_one({
        "_id": generate_object_id(),
        "purpose": purpose,
        "email": email,
        "user_id": user_id,
        "otp_hash": _token_hash(otp),
        "payload": payload or {},
        "attempts": 0,
        "created_at": now,
        "expires_at": datetime.now() + timedelta(minutes=AUTH_OTP_EXPIRE_MINUTES),
        "used_at": None,
        "ip_address": _client_ip(request),
        "user_agent": request.headers.get("user-agent", ""),
    })


async def _send_otp_or_raise(email: str, otp: str, purpose: str, customer_name: str = "") -> None:
    if not mail_configured():
        raise HTTPException(
            status_code=500,
            detail="Gmail SMTP is not configured. Please set MAIL_USERNAME and MAIL_PASSWORD.",
        )
    sent = await send_auth_otp_email(email, otp, purpose, customer_name)
    if not sent:
        raise HTTPException(
            status_code=500,
            detail="Could not send OTP to Gmail. Please check SMTP Gmail app password/settings.",
        )


def _consume_auth_otp(request: Request, purpose: str, email: str, otp: str) -> dict[str, Any]:
    db = get_db()
    clean_email = email.strip().lower()
    clean_otp = otp.strip()
    if not clean_email or not clean_otp:
        raise HTTPException(status_code=400, detail="Email and OTP are required")
    if not clean_otp.isdigit() or len(clean_otp) != 6:
        raise HTTPException(status_code=400, detail="OTP must be 6 digits")

    now_dt = datetime.now()
    record = db.auth_otps.find_one({
        "purpose": purpose,
        "email": clean_email,
        "otp_hash": _token_hash(clean_otp),
        "used_at": None,
        "expires_at": {"$gt": now_dt},
    })
    if not record:
        active = db.auth_otps.find_one({
            "purpose": purpose,
            "email": clean_email,
            "used_at": None,
            "expires_at": {"$gt": now_dt},
        })
        if active:
            attempts = int(active.get("attempts", 0)) + 1
            update: dict[str, Any] = {"attempts": attempts}
            if attempts >= AUTH_OTP_MAX_ATTEMPTS:
                update["used_at"] = now_iso()
                update["revoked_reason"] = "too_many_attempts"
            db.auth_otps.update_one({"_id": active["_id"]}, {"$set": update})
        raise HTTPException(status_code=400, detail="OTP is invalid or expired")

    db.auth_otps.update_one(
        {"_id": record["_id"]},
        {
            "$set": {
                "used_at": now_iso(),
                "used_ip_address": _client_ip(request),
                "used_user_agent": request.headers.get("user-agent", ""),
            }
        },
    )
    return record


def record_login_history(
    request: Request,
    email: str,
    user: dict[str, Any] | None = None,
    success: bool = True,
    reason: str = "",
) -> None:
    db = get_db()
    now = now_iso()
    doc = {
        "_id": generate_object_id(),
        "user_id": user.get("_id") if user else "",
        "name": user.get("name", "") if user else "",
        "email": email,
        "role_name": user.get("role_name", "") if user else "",
        "success": success,
        "reason": reason,
        "ip_address": _client_ip(request),
        "user_agent": request.headers.get("user-agent", ""),
        "created_at": now,
    }
    db.login_history.insert_one(doc)
    if user and success:
        db.users.update_one(
            {"_id": user["_id"]},
            {
                "$set": {
                    "last_login_at": now,
                    "last_login_ip": doc["ip_address"],
                    "last_login_user_agent": doc["user_agent"],
                    "updated_at": now,
                },
                "$inc": {"login_count": 1},
            },
        )


@router.post("/register")
async def register(payload: RegisterRequest, request: Request) -> dict[str, Any]:
    if not mail_configured():
        raise HTTPException(status_code=503, detail="ការផ្ញើ OTP មិនទាន់បានកំណត់នៅលើម៉ាស៊ីនមេ។")
    db = get_db()
    email = payload.email.strip().lower()
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    existing = db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    otp = _new_otp()
    pending_user = {
        "name": payload.name.strip(),
        "email": email,
        "password": hash_password(payload.password),
        "phone": (payload.phone or "").strip(),
        # Public registration can never choose a privileged role.
        "role_name": "Customer",
        "referred_by_code": _normalize_referral_code(payload.referred_by_code),
    }
    _store_auth_otp(request, "register", email, otp, payload=pending_user)
    await _send_otp_or_raise(email, otp, "register", pending_user["name"])
    return _otp_response(
        "OTP has been sent to your Gmail. Enter it to finish registration.",
        {"email": email, "verification_required": True},
    )


@router.post("/register/verify")
def verify_register(payload: RegisterVerifyRequest, request: Request) -> dict[str, Any]:
    db = get_db()
    email = payload.email.strip().lower()
    record = _consume_auth_otp(request, "register", email, payload.otp)
    pending_user = record.get("payload") or {}
    if not pending_user:
        raise HTTPException(status_code=400, detail="Registration session is invalid")

    existing = db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    now = now_iso()
    user_id = generate_object_id()
    user_doc = {
        "_id": user_id,
        "name": pending_user.get("name", ""),
        "email": email,
        "password": pending_user.get("password", ""),
        "phone": pending_user.get("phone", ""),
        "role_name": pending_user.get("role_name") or "Customer",
        "status": "Active",
        "referral_code": _generate_referral_code(db),
        "loyalty_points": 0,
        "loyalty_lifetime_points": 0,
        "email_verified_at": now,
        "created_at": now,
    }

    referred_by_code = _normalize_referral_code(pending_user.get("referred_by_code"))
    if referred_by_code:
        referrer = db.users.find_one({"referral_code": referred_by_code})
        if referrer and str(referrer.get("email", "")).lower() != email:
            user_doc["loyalty_points"] = REFERRAL_BONUS_POINTS
            user_doc["loyalty_lifetime_points"] = REFERRAL_BONUS_POINTS
            referrer_id = str(referrer["_id"])
            db.users.update_one(
                {"_id": referrer_id},
                {
                    "$inc": {
                        "loyalty_points": REFERRAL_BONUS_POINTS,
                        "loyalty_lifetime_points": REFERRAL_BONUS_POINTS,
                    },
                    "$set": {"updated_at": now},
                },
            )
            _wallet_points_transaction(
                db,
                referrer_id,
                REFERRAL_BONUS_POINTS,
                "Referral bonus from a new customer registration",
                related_user_id=user_doc["_id"],
            )
            _wallet_points_transaction(
                db,
                user_doc["_id"],
                REFERRAL_BONUS_POINTS,
                "Welcome referral bonus",
                related_user_id=referrer_id,
            )
            _notify_referral_points(
                db,
                referrer_id,
                "Referral Bonus!",
                f"A new user joined using your referral code. You earned {REFERRAL_BONUS_POINTS} points!",
            )
            _notify_referral_points(
                db,
                user_doc["_id"],
                "Welcome Bonus!",
                f"You earned {REFERRAL_BONUS_POINTS} points for using a referral code!",
            )

    db.users.insert_one(user_doc)
    safe = serialize_doc(user_doc)
    if safe:
        safe.pop("password", None)
    return {"success": True, **authenticated_user_response(user_doc)}


@router.post("/register/resend")
async def resend_register_otp(
    payload: ForgotPasswordRequest,
    request: Request,
) -> dict[str, Any]:
    db = get_db()
    email = payload.email.strip().lower()
    if db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")

    pending = db.auth_otps.find_one(
        {"purpose": "register", "email": email, "used_at": None},
        sort=[("created_at", -1)],
    )
    pending_user = pending.get("payload") if pending else None
    if not pending_user:
        raise HTTPException(status_code=400, detail="Please start registration again")

    otp = _new_otp()
    _store_auth_otp(request, "register", email, otp, payload=pending_user)
    await _send_otp_or_raise(email, otp, "register", pending_user.get("name", ""))
    return _otp_response(
        "A new OTP has been sent to your Gmail.",
        {"email": email, "verification_required": True},
    )


def _get_google_redirect_uri(request: Request) -> str:
    return GOOGLE_REDIRECT_URI or str(request.url_for("google_callback"))


_GOOGLE_TICKET_COOKIE = "kc_google_ticket"
_GOOGLE_TICKET_PATH = "/api/auth/google/session"
_GOOGLE_TICKET_AGE = 90
_NO_STORE = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}


def _google_ticket_signature(payload: str) -> str:
    return hmac.new(
        AUTH_SECRET.encode("utf-8"),
        ("kc-google-web-ticket:" + payload).encode("ascii"),
        hashlib.sha256,
    ).hexdigest()


def _issue_google_ticket(user_id: str) -> str:
    envelope = json.dumps([str(user_id), int(time.time()) + _GOOGLE_TICKET_AGE]).encode()
    payload = base64.urlsafe_b64encode(envelope).decode("ascii")
    return payload + "." + _google_ticket_signature(payload)


def _google_ticket_user_id(ticket: str) -> str | None:
    if len(ticket) > 512 or not ticket.isascii():
        return None
    payload, sep, signature = ticket.partition(".")
    if not sep or not hmac.compare_digest(signature, _google_ticket_signature(payload)):
        return None
    try:
        user_id, expiry = json.loads(base64.urlsafe_b64decode(payload))
    except (ValueError, TypeError):
        return None
    return user_id if isinstance(user_id, str) and isinstance(expiry, int) and expiry > time.time() else None


@router.post("/google/session")
def google_web_session(request: Request):
    if request.headers.get("X-KC-Google-Session") != "1":
        raise HTTPException(status_code=403, detail="Start Google sign-in again.")
    uid = _google_ticket_user_id(request.cookies.get(_GOOGLE_TICKET_COOKIE, ""))
    user = get_db().users.find_one({"_id": uid}) if uid else None
    if not user or str(user.get("role_name") or "").lower() != "customer" or str(
        user.get("status") or "Active"
    ).lower() != "active":
        response = JSONResponse({"detail": "Start Google sign-in again."}, status_code=401, headers=_NO_STORE)
    else:
        response = JSONResponse({"success": True, **authenticated_user_response(user)}, headers=_NO_STORE)
    response.delete_cookie(_GOOGLE_TICKET_COOKIE, path=_GOOGLE_TICKET_PATH)
    return response


_ADMIN_SETUP_PATH = "/api/auth/admin-setup"
_ADMIN_SETUP_COOKIE = "kc_admin_enroll"
_ADMIN_SETUP_TTL = 300


def _configured_admin_email() -> str:
    return os.getenv("KC_ADMIN_ENROLL_EMAIL", "").strip().lower()


def _admin_enrollment_signature(payload: str) -> str:
    return hmac.new(
        AUTH_SECRET.encode("utf-8"),
        ("kc-admin-bootstrap:" + payload).encode("ascii"),
        hashlib.sha256,
    ).hexdigest()


def _issue_admin_enrollment(email: str) -> str:
    body = json.dumps([email, int(time.time()) + _ADMIN_SETUP_TTL, secrets.token_urlsafe(18)])
    payload = base64.urlsafe_b64encode(body.encode()).decode("ascii")
    return payload + "." + _admin_enrollment_signature(payload)


def _admin_enrollment_email(request: Request) -> str | None:
    ticket = request.cookies.get(_ADMIN_SETUP_COOKIE, "")
    if len(ticket) > 1024 or not ticket.isascii():
        return None
    payload, sep, signature = ticket.partition(".")
    if not sep or not hmac.compare_digest(signature, _admin_enrollment_signature(payload)):
        return None
    try:
        email, expiry, _ = json.loads(base64.urlsafe_b64decode(payload))
    except (ValueError, TypeError):
        return None
    allowed = _configured_admin_email()
    return allowed if allowed and email == allowed and isinstance(expiry, int) and expiry > time.time() else None


def _admin_setup_page(body: str, status: int = 200) -> HTMLResponse:
    return HTMLResponse(
        '<!doctype html><html lang="km"><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>K&amp;C Store · Admin</title><style>'
        'body{font:1rem system-ui,sans-serif;max-width:35rem;margin:2rem auto;padding:1rem;line-height:1.6}'
        'input{box-sizing:border-box;width:100%;font:inherit;padding:.55rem;margin:.3rem 0 .8rem}'
        'button,a.primary{display:inline-block;background:#17652e;color:#fff;padding:.6rem 1rem;border:0;border-radius:.4rem;font:inherit}'
        '</style><main><h1>រៀបចំគណនី Admin</h1>' + body + '</main></html>',
        status_code=status,
        headers={**_NO_STORE, "Content-Security-Policy":
                 "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"},
    )


def _admin_setup_closed():
    return _admin_setup_page('<p>គណនីនេះមិនអាចកំណត់តាមទំព័រនេះបានទេ។</p><a href="/login">ត្រឡប់ទៅ Login</a>', 403)


def _admin_account_can_enroll(user: dict[str, Any] | None) -> bool:
    if not user:
        return True
    # Only the designated verified owner can adopt an existing active customer account.
    return (str(user.get("status") or "Active").strip().lower() == "active"
            and str(user.get("role_name") or "").strip().lower() == "customer")


def _admin_setup_csrf(request: Request) -> str:
    return hmac.new(AUTH_SECRET.encode("utf-8"), ("kc-admin-form:" +
                    request.cookies.get(_ADMIN_SETUP_COOKIE, "")).encode(), hashlib.sha256).hexdigest()


@router.get("/admin-setup", response_class=HTMLResponse)
def admin_setup_form(request: Request):
    if not _configured_admin_email():
        return _admin_setup_closed()
    email = _admin_enrollment_email(request)
    if not email:
        return _admin_setup_page(
            '<p>ផ្ទៀងផ្ទាត់ Gmail ដែលបានអនុញ្ញាតសិន។</p>'
            '<a class="primary" href="/api/auth/google?purpose=admin-setup">ផ្ទៀងផ្ទាត់ជាមួយ Google</a>'
        )
    user = get_db().users.find_one({"email": email})
    if not _admin_account_can_enroll(user):
        return _admin_setup_closed()
    notice = ('<p>គណនី Customer នេះនឹងប្ដូរទៅ Admin។ ទិន្នន័យចាស់នៅដដែល '
              'ប៉ុន្តែបន្ទាប់មកត្រូវចូលជា Admin ដោយពាក្យសម្ងាត់របស់ហាង។</p>') if user else ''
    existing = bool(user and user.get("password"))
    fields = ('<label>ពាក្យសម្ងាត់ហាងដែលបងប្រើស្រាប់'
              '<input name="current_password" type="password" autocomplete="current-password" required></label>') if existing else ''
    required = '' if existing else ' required'
    new_note = ' (ទុកទទេបើចង់រក្សាពាក្យសម្ងាត់ដែលប្រើស្រាប់)' if existing else ''
    return _admin_setup_page(
        '<p>Gmail បានផ្ទៀងផ្ទាត់៖ <strong>' + escape(email) + '</strong></p>' + notice +
        '<p>កុំប្រើពាក្យសម្ងាត់ Gmail នៅទីនេះ។</p><form method="post">'
        '<input type="hidden" name="csrf" value="' + _admin_setup_csrf(request) + '">' + fields +
        '<label>ពាក្យសម្ងាត់ហាងថ្មី (យ៉ាងតិច 12 តួអក្សរ)' + new_note +
        '<input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128"' + required + '></label>'
        '<label>វាយពាក្យសម្ងាត់ថ្មីម្តងទៀត<input name="confirm" type="password" autocomplete="new-password"' + required + '></label>'
        '<button type="submit">បើកសិទ្ធិ Admin</button></form>'
    )


@router.post("/admin-setup")
def complete_admin_setup(request: Request, password: str = Form(""), confirm: str = Form(""),
                         current_password: str = Form(""), csrf: str = Form("")):
    origin = urlsplit(_get_google_redirect_uri(request))
    if request.headers.get("origin") not in (None, "null", f"{origin.scheme}://{origin.netloc}"):
        return _admin_setup_closed()
    email = _admin_enrollment_email(request)
    if not email or not csrf.isascii() or not hmac.compare_digest(csrf, _admin_setup_csrf(request)):
        return _admin_setup_closed()
    db = get_db()
    user = db.users.find_one({"email": email})
    if not _admin_account_can_enroll(user):
        return _admin_setup_closed()
    old_hash = str(user.get("password") or "") if user else ""
    retry = '<p><a href="' + _ADMIN_SETUP_PATH + '">ត្រឡប់មកផ្ទាំងរៀបចំ Admin</a></p>'
    if old_hash and (len(current_password) > 128 or not verify_password(current_password, old_hash)):
        return _admin_setup_page('<p>ពាក្យសម្ងាត់ហាងដែលប្រើស្រាប់មិនត្រឹមត្រូវទេ។</p>' + retry, 400)
    if not password and not confirm and old_hash and len(current_password) >= 12:
        new_hash = old_hash
    elif 12 <= len(password) <= 128 and password == confirm:
        new_hash = hash_password(password)
    else:
        return _admin_setup_page('<p>សូមប្រើពាក្យសម្ងាត់ហាងយ៉ាងតិច 12 តួអក្សរ ហើយវាយបញ្ជាក់ឲ្យដូចគ្នា។</p>' + retry, 400)
    now = now_iso()
    changes = {"password": new_hash, "role_name": "Admin", "updated_at": now,
               "session_version": secrets.token_urlsafe(24)}
    if user:
        # Keep the existing customer identity and records if the verified owner adopts that account.
        result = db.users.update_one({"_id": user["_id"], "email": email, "role_name": user["role_name"],
                                      "password": user.get("password")}, {"$set": changes})
        if not result.modified_count:
            return _admin_setup_closed()
    else:
        db.users.insert_one({"_id": generate_object_id(), "name": email.split("@", 1)[0],
                             "email": email, "status": "Active", "created_at": now, **changes})
    response = _admin_setup_page('<p>បានកំណត់គណនី Admin រួច។</p><a class="primary" href="/login">ចូល Dashboard Admin</a>')
    response.delete_cookie(_ADMIN_SETUP_COOKIE, path=_ADMIN_SETUP_PATH)
    return response


@router.get("/google")
def google_login(request: Request, platform: str | None = None, purpose: str | None = None):
    if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        raise HTTPException(status_code=503, detail="Google Login មិនទាន់បានកំណត់នៅលើម៉ាស៊ីនមេ។")
    is_mobile = str(platform or "").strip().lower() in {"mobile", "app", "flutter"}
    if is_mobile:
        raise HTTPException(status_code=400, detail="Open the K & C Store website to sign in with Google.")
    redirect_uri = _get_google_redirect_uri(request)
    params = {
        "response_type": "code",
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": redirect_uri,
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "consent select_account",
    }
    enrolling = purpose == "admin-setup"
    if enrolling and not _configured_admin_email():
        raise HTTPException(status_code=403, detail="Admin setup is not enabled.")
    state = ("admin-setup." if enrolling else "web.") + secrets.token_urlsafe(32)
    params["state"] = state
    google_auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"
    response = RedirectResponse(url=google_auth_url)
    response.set_cookie("kc_google_state", state, max_age=600, httponly=True,
                        samesite="lax", secure=redirect_uri.startswith("https://"),
                        path="/api/auth/google/callback")
    return response


@router.get("/google/callback")
async def google_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
):
    saved_state = request.cookies.get("kc_google_state", "")
    if not state or not saved_state or not secrets.compare_digest(state.encode(), saved_state.encode()):
        raise HTTPException(status_code=400, detail="Google Login session expired. Start again from Login.")
    enrolling = state.startswith("admin-setup.")
    if not state.startswith("web.") and not enrolling:
        raise HTTPException(status_code=400, detail="Open the K & C Store website to sign in with Google.")

    def auth_redirect(params: dict[str, str]) -> RedirectResponse:
        response = RedirectResponse(url=f"/login?{urlencode(params)}", headers=_NO_STORE)
        response.delete_cookie("kc_google_state", path="/api/auth/google/callback")
        return response

    if not code:
        if enrolling:
            return RedirectResponse(url=_ADMIN_SETUP_PATH, headers=_NO_STORE)
        return auth_redirect({"error": "google_auth_cancelled"})

    try:
        token_url = "https://oauth2.googleapis.com/token"
        redirect_uri = _get_google_redirect_uri(request)
        token_data = {
            "code": code,
            "client_id": GOOGLE_CLIENT_ID,
            "client_secret": GOOGLE_CLIENT_SECRET,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        }

        token_req = requests.Request()
        async with httpx.AsyncClient(timeout=10.0) as client:
            token_res = await client.post(token_url, data=token_data)
            token_res.raise_for_status()
            token_info = token_res.json()

        id_info = id_token.verify_oauth2_token(
            token_info["id_token"],
            token_req,
            GOOGLE_CLIENT_ID,
            clock_skew_in_seconds=30,
        )

        if id_info.get("email_verified") is not True or not id_info.get("email"):
            raise HTTPException(status_code=403, detail="A verified Google email is required.")
        email = str(id_info["email"]).strip().lower()
        if enrolling:
            if not _configured_admin_email() or email != _configured_admin_email():
                return _admin_setup_closed()
            response = RedirectResponse(url=_ADMIN_SETUP_PATH, headers=_NO_STORE)
            response.delete_cookie("kc_google_state", path="/api/auth/google/callback")
            response.set_cookie(_ADMIN_SETUP_COOKIE, _issue_admin_enrollment(email), httponly=True,
                                secure=redirect_uri.startswith("https://"), samesite="lax",
                                max_age=_ADMIN_SETUP_TTL, path=_ADMIN_SETUP_PATH)
            return response
        db = get_db()
        user = db.users.find_one({"email": email})
        if user and (str(user.get("status") or "Active").lower() != "active"
                     or str(user.get("role_name") or "").lower() != "customer"):
            raise HTTPException(status_code=403, detail="Sign in to this account using its own password.")

        if not user:
            user_doc = {
                "_id": generate_object_id(), "name": id_info.get("name", ""), "email": email,
                "avatar_url": id_info.get("picture", ""), "role_name": "Customer", "status": "Active",
                "referral_code": _generate_referral_code(db), "loyalty_points": 0, "loyalty_lifetime_points": 0,
                "created_at": now_iso(),
            }
            db.users.insert_one(user_doc)
            user = user_doc

        record_login_history(request, email, user, True, "google_login")
        user = db.users.find_one({"_id": user["_id"]}) or user
        user = _ensure_referral_code(db, user)
        response = auth_redirect({"google": "ready"})
        response.set_cookie(
            _GOOGLE_TICKET_COOKIE, _issue_google_ticket(str(user["_id"])),
            httponly=True, secure=redirect_uri.startswith("https://"), samesite="strict",
            max_age=_GOOGLE_TICKET_AGE, path=_GOOGLE_TICKET_PATH,
        )
        return response
    except HTTPException:
        raise
    except Exception as e:
        message = str(e)
        if "Token used too early" in message or "token used too early" in message.lower():
            return auth_redirect({"error": "google_clock_skew"})
        raise HTTPException(status_code=502, detail="Google login did not complete. Check the server configuration and try again.") from e


@router.get("/me")
def current_profile(user: dict[str, Any] = Depends(get_current_user)):
    # Return only the signed-in user's own public profile details.
    profile = {key: str(user.get(key) or "") for key in ("name", "email", "role_name", "avatar_url")}
    profile["status"] = str(user.get("status") or "Active")
    return JSONResponse({"user": profile}, headers=_NO_STORE)


@router.post("/login")
def login(payload: LoginRequest, request: Request) -> dict[str, Any]:
    db = get_db()
    email = payload.email.strip().lower()
    user = db.users.find_one({"email": email})
    stored_password = user.get("password", "") if user else ""
    if not user or not verify_password(payload.password, stored_password) or str(
        user.get("status") or "Active"
    ).strip().lower() != "active":
        record_login_history(request, email, user, False, "invalid_credentials")
        raise HTTPException(status_code=401, detail="Invalid email or password")

    if is_legacy_password_hash(stored_password):
        db.users.update_one(
            {"_id": user["_id"]},
            {"$set": {"password": hash_password(payload.password), "password_upgraded_at": now_iso()}},
        )

    record_login_history(request, email, user, True, "password_login")
    user = db.users.find_one({"_id": user["_id"]}) or user
    user = _ensure_referral_code(db, user)
    return {"success": True, **authenticated_user_response(user)}


@router.get("/login-history")
def login_history(limit: int = 100, _admin: dict[str, Any] = Depends(require_admin)) -> dict[str, Any]:
    db = get_db()
    rows = list(db.login_history.find().sort("created_at", -1).limit(max(1, min(limit, 300))))
    return {"success": True, "login_history": [serialize_doc(row) for row in rows]}


@router.post("/forgot-password")
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
) -> dict[str, Any]:
    db = get_db()
    email = payload.email.strip().lower()
    user = db.users.find_one({"email": email})

    if not user:
        raise HTTPException(status_code=404, detail="Email is not registered. Please register first.")

    otp = _new_otp()
    _store_auth_otp(request, "password_reset", email, otp, user_id=user["_id"])
    await _send_otp_or_raise(email, otp, "password_reset", user.get("name", ""))
    return _otp_response(
        "OTP has been sent to your Gmail. Enter it with your new password.",
        {"email": email},
    )


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, request: Request) -> dict[str, Any]:
    db = get_db()
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    token = payload.token.strip()
    reset: dict[str, Any] | None = None
    if token:
        reset = db.password_resets.find_one({
            "token_hash": _token_hash(token),
            "used_at": None,
            "expires_at": {"$gt": datetime.now()},
        })
        if not reset:
            raise HTTPException(status_code=400, detail="Reset link is invalid or expired")
    else:
        email = payload.email.strip().lower()
        reset = _consume_auth_otp(request, "password_reset", email, payload.otp)

    user = db.users.find_one({"_id": reset["user_id"]})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password": hash_password(payload.password),
                "password_reset_at": now_iso(),
                "updated_at": now_iso(),
            }
        },
    )
    if token:
        db.password_resets.update_one(
            {"_id": reset["_id"]},
            {
                "$set": {
                    "used_at": now_iso(),
                    "used_ip_address": _client_ip(request),
                    "used_user_agent": request.headers.get("user-agent", ""),
                }
            },
        )
        db.password_resets.update_many(
            {"user_id": user["_id"], "used_at": None},
            {"$set": {"used_at": now_iso(), "revoked_reason": "new_password_set"}},
        )
    db.auth_otps.update_many(
        {"user_id": user["_id"], "purpose": "password_reset", "used_at": None},
        {"$set": {"used_at": now_iso(), "revoked_reason": "new_password_set"}},
    )
    return {"success": True, "message": "Password reset successfully. Please login with your new password."}

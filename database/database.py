from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import uuid
from datetime import datetime
from typing import Any

from config import UPLOADS_DIR
from database.mysql_store import Database, ensure_schema, ping, transaction

UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
PASSWORD_HASH_ALGORITHM = "pbkdf2_sha256"
PASSWORD_HASH_ITERATIONS = int(os.getenv("PASSWORD_HASH_ITERATIONS", "260000"))


def get_db():
    return Database()


def run_in_transaction(callback):
    return transaction(callback)


def ensure_indexes():
    ensure_schema()


def ping_database():
    ping()


def now_iso() -> str:
    return datetime.now().isoformat(sep=" ", timespec="seconds")


def _legacy_sha256(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PASSWORD_HASH_ITERATIONS,
    ).hex()
    return f"{PASSWORD_HASH_ALGORITHM}${PASSWORD_HASH_ITERATIONS}${salt}${digest}"


def is_legacy_password_hash(hashed: str) -> bool:
    return len(str(hashed or "")) == 64 and all(char in "0123456789abcdef" for char in str(hashed).lower())


def verify_password(password: str, hashed: str) -> bool:
    stored = str(hashed or "")
    if stored.startswith(f"{PASSWORD_HASH_ALGORITHM}$"):
        try:
            _, iterations, salt, digest = stored.split("$", 3)
            expected = hashlib.pbkdf2_hmac(
                "sha256",
                password.encode("utf-8"),
                salt.encode("utf-8"),
                int(iterations),
            ).hex()
        except (TypeError, ValueError):
            return False
        return hmac.compare_digest(expected, digest)

    if is_legacy_password_hash(stored):
        return hmac.compare_digest(_legacy_sha256(password), stored)

    return False


def generate_order_code() -> str:
    return f"ORD-{uuid.uuid4().hex[:8].upper()}"


def generate_object_id() -> str:
    return uuid.uuid4().hex


def serialize_doc(doc: dict[str, Any] | None) -> dict[str, Any] | None:
    if doc is None:
        return None

    result = dict(doc)
    if "_id" in result:
        str_id = str(result["_id"])
        result["id"] = str_id
        result["_id"] = str_id
    return result



def serialize_docs(docs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [doc for doc in (serialize_doc(item) for item in docs) if doc is not None]

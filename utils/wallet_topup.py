"""Wallet top-up foundation.

No live provider adapter is registered here. Only a server-side, authenticated
bank adapter may construct provider results. Never pass browser/callback values
directly to this service as proof of settlement.
"""
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from hashlib import sha256
from typing import Protocol
from urllib.parse import urlsplit
from fastapi import HTTPException
from utils.payway_manual import bank_reference_key


@dataclass(frozen=True)
class PaymentPresentation:
    transaction_id: str
    merchant_id: str
    currency: str
    amount_cents: int
    hosted_url: str


@dataclass(frozen=True)
class BankSettlement:
    transaction_id: str
    merchant_id: str
    currency: str
    amount_cents: int
    bank_reference: str
    status: str  # normalized by the authenticated adapter: PAID / PENDING / etc.


class VerifiedGateway(Protocol):
    merchant_id: str
    def create_payment(self, transaction_id: str, amount_cents: int, currency: str) -> PaymentPresentation: ...
    def check_payment(self, transaction_id: str) -> BankSettlement: ...


def now_epoch():
    return int(datetime.now(timezone.utc).timestamp())


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def public_intent(row):
    return {**{k: row.get(k) for k in ("_id", "status", "amount_cents", "currency")},
            "hosted_url": row.get("hosted_url") if row.get("status") == "Pending" and row.get("create_state") == "Ready" else None}


class WalletTopUpEngine:
    """Provider-neutral, transaction-backed top-up. Gateway injected by trusted server code."""
    def __init__(self, get_db, transaction, gateway: VerifiedGateway | None, clock=now_epoch):
        self.get_db = get_db
        self.transaction = transaction
        self.gateway = gateway
        self.clock = clock

    def _gateway(self):
        if not self.gateway or not self.gateway.merchant_id:
            raise HTTPException(503, "Automatic wallet top-up is unavailable.")
        return self.gateway

    def start(self, owner: str, request_id: str, amount_cents: int):
        gateway = self._gateway()
        if not owner or not isinstance(request_id, str) or not 16 <= len(request_id) <= 100:
            raise HTTPException(400, "Invalid top-up request.")
        if type(amount_cents) is not int or not 100 <= amount_cents <= 50000:
            raise HTTPException(400, "Choose an amount from USD 1.00 to USD 500.00.")
        intent_id = sha256(f"{owner}\0{request_id}".encode()).hexdigest()
        transaction_id = "WT" + intent_id[:18]

        def reserve():
            db = self.get_db()
            user = db.users.find_one({"_id": owner})
            if not user or str(user.get("status") or "Active").lower() != "active":
                raise HTTPException(403, "Wallet account unavailable.")
            existing = db.wallet_topups.find_one({"_id": intent_id})
            if existing:
                if existing["amount_cents"] != amount_cents:
                    raise HTTPException(409, "Request already used for a different amount.")
                return existing, False
            if db.wallet_topups.find_one({"user_id": owner, "status": "Pending"}):
                raise HTTPException(409, "Resolve the existing pending wallet top-up first.")
            row = {"_id": intent_id, "user_id": owner, "transaction_id": transaction_id,
                   "merchant_id": gateway.merchant_id, "amount_cents": amount_cents, "currency": "USD",
                   "status": "Pending", "create_state": "Creating", "created_at": now_iso(), "next_check_epoch": 0}
            db.wallet_topups.insert_one(row)
            return row, True

        row, created = self.transaction(reserve)
        if not created:
            return public_intent(row)
        try:
            presentation = gateway.create_payment(transaction_id, amount_cents, "USD")
            u = urlsplit(presentation.hosted_url)
            if (presentation.transaction_id != transaction_id or presentation.merchant_id != row["merchant_id"]
                    or presentation.currency != "USD" or presentation.amount_cents != amount_cents
                    or u.scheme != "https" or u.hostname not in {"qrapi.payway.com.kh", "checkout.payway.com.kh"}
                    or u.username or u.password or u.port not in (None, 443)):
                raise ValueError("Unexpected gateway response")
        except Exception:
            # Creation may have reached the bank even if the response was lost.
            # Keep pending and prevent duplicate creation or double payment.
            self.transaction(lambda: self.get_db().wallet_topups.update_one(
                {"_id": intent_id, "status": "Pending"}, {"$set":{"create_state":"Unknown"}}))
            raise HTTPException(503, "Payment not ready. Check the pending top-up; do not pay twice.")
        self.transaction(lambda: self.get_db().wallet_topups.update_one(
            {"_id": intent_id, "status":"Pending"}, {"$set":{"create_state":"Ready", "hosted_url":presentation.hosted_url}}))
        return public_intent(self.get_db().wallet_topups.find_one({"_id":intent_id}))

    def check(self, owner: str, intent_id: str):
        gateway = self._gateway()
        def reserve_check():
            db = self.get_db()
            row = db.wallet_topups.find_one({"_id": intent_id, "user_id": owner})
            if not row:
                raise HTTPException(404, "Top-up not found.")
            if row["status"] == "Paid":
                return row, False
            if row["status"] != "Pending" or gateway.merchant_id != row["merchant_id"]:
                raise HTTPException(409, "Top-up needs reconciliation.")
            if int(row.get("next_check_epoch") or 0) > self.clock():
                return row, False
            db.wallet_topups.update_one({"_id":intent_id}, {"$set":{"next_check_epoch":self.clock()+15}})
            return row, True
        row, should_check = self.transaction(reserve_check)
        if not should_check:
            return public_intent(row)
        try:
            settlement = gateway.check_payment(row["transaction_id"])
        except Exception:
            raise HTTPException(503, "Bank check unavailable; your top-up remains pending. Do not pay again.")
        if settlement.status != "PAID":
            return public_intent(row)
        if (settlement.transaction_id != row["transaction_id"] or settlement.merchant_id != row["merchant_id"]
                or settlement.currency != row["currency"] or settlement.amount_cents != row["amount_cents"]):
            raise HTTPException(409, "Bank result does not match the pending top-up.")
        try:
            reference = bank_reference_key(settlement.bank_reference)
        except ValueError as exc:
            raise HTTPException(409, "Missing valid bank reference.") from exc

        def settle():
            db = self.get_db()
            current = db.wallet_topups.find_one({"_id":intent_id, "user_id":owner})
            if current["status"] == "Paid":
                return current
            if current["status"] != "Pending" or current["amount_cents"] != settlement.amount_cents:
                raise HTTPException(409, "Top-up state changed.")
            if db.payment_webhooks.find_one({"_id":reference}):
                raise HTTPException(409, "Bank reference has already been reconciled.")
            user = db.users.find_one({"_id":owner})
            if not user or str(user.get("status") or "Active").lower() != "active":
                raise HTTPException(409, "Wallet account requires reconciliation.")
            amount = float(Decimal(current["amount_cents"]) / Decimal(100))
            stamp = now_iso()
            # Reference registry shared with manual order confirmations prevents
            # the same actual bank reference crediting two different purposes.
            db.payment_webhooks.insert_one({"_id":reference, "transaction_id":reference,
                "wallet_topup_id":intent_id, "amount":amount, "currency":"USD", "status":"VERIFIED_WALLET_TOPUP", "created_at":stamp})
            db.wallet_transactions.insert_one({"_id":"topup:"+intent_id, "user_id":owner,
                "type":"top_up", "amount":amount, "description":"Bank-verified wallet top-up",
                "created_at":stamp, "wallet_topup_id":intent_id})
            db.users.update_one({"_id":owner}, {"$inc":{"wallet_balance":amount}, "$set":{"updated_at":stamp}})
            db.wallet_topups.update_one({"_id":intent_id, "status":"Pending"},
                {"$set":{"status":"Paid", "paid_at":stamp, "bank_reference_key":reference}})
            return db.wallet_topups.find_one({"_id":intent_id})
        return public_intent(self.transaction(settle))

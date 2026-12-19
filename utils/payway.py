"""Server-only ABA PayWay QR client. Live configuration is staged, not wired into checkout."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation

from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

SANDBOX = "https://checkout-sandbox.payway.com.kh"
PRODUCTION = "https://checkout.payway.com.kh"
QR_FIELDS = (
    "req_time", "merchant_id", "tran_id", "amount", "items",
    "first_name", "last_name", "email", "phone", "purchase_type",
    "payment_option", "callback_url", "return_deeplink", "currency",
    "custom_fields", "return_params", "payout", "lifetime",
    "qr_image_template", "credit_narration", "debit_narration",
)

class PayWayError(Exception):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def usd(value) -> Decimal:
    try:
        amount = Decimal(str(value))
        if not amount.is_finite() or amount <= 0 or amount > Decimal("99999.99") or amount != amount.quantize(Decimal("0.01")):
            raise ValueError
        return amount.quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise PayWayError("Invalid USD amount") from exc

@dataclass(frozen=True)
class PayWay:
    merchant_id: str
    key: str = field(repr=False)
    environment: str = "sandbox"

    def __post_init__(self):
        if self.environment not in {"sandbox", "production"}:
            raise PayWayError("Unknown PayWay environment")

    @classmethod
    def from_env(cls):
        if os.getenv("PAYWAY_SANDBOX_ENABLED", "").lower() != "true":
            return None
        merchant = os.getenv("PAYWAY_SANDBOX_MERCHANT_ID", "").strip()
        key = os.getenv("PAYWAY_SANDBOX_API_KEY", "").strip()
        # Never reconcile test payments into the production store database.
        db_name = os.getenv("MYSQL_DATABASE", "")
        if not db_name.endswith("_sandbox") or not re.fullmatch(r"[A-Za-z0-9_-]{1,20}", merchant) or not key:
            return None
        return cls(merchant, key)

    @classmethod
    def from_production_env(cls):
        """Explicit staging entry point; never called by the sandbox checkout."""
        if os.getenv("PAYWAY_PRODUCTION_ENABLED", "").lower() != "true":
            return None
        if not os.getenv("MYSQL_DATABASE", "").strip() or os.getenv("MYSQL_DATABASE", "").endswith("_sandbox"):
            return None
        merchant = os.getenv("PAYWAY_PRODUCTION_MERCHANT_ID", "").strip()
        key = os.getenv("PAYWAY_PRODUCTION_API_KEY", "").strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,20}", merchant) or not key:
            return None
        sandbox_merchant = os.getenv("PAYWAY_SANDBOX_MERCHANT_ID", "").strip()
        sandbox_key = os.getenv("PAYWAY_SANDBOX_API_KEY", "").strip()
        if merchant == sandbox_merchant or (sandbox_key and hmac.compare_digest(key.encode(), sandbox_key.encode())):
            return None
        return cls(merchant, key, "production")

    def hash(self, value: str) -> str:
        return base64.b64encode(hmac.new(self.key.encode(), value.encode(), hashlib.sha512).digest()).decode()

    def _request(self, path: str, payload: dict) -> dict:
        try:
            request = Request(
                (PRODUCTION if self.environment == "production" else SANDBOX) + path, data=json.dumps(payload).encode(),
                headers={"Content-Type": "application/json"}, method="POST",
            )
            # Reject redirects so signed requests never leave the fixed provider origin.
            with build_opener(NoRedirect()).open(request, timeout=10) as response:
                if response.status != 200:
                    raise PayWayError("PayWay did not accept the request")
                raw = response.read(2_000_001)
                if len(raw) > 2_000_000:
                    raise PayWayError("PayWay response exceeded the expected size")
                data = json.loads(raw)
            if not isinstance(data, dict):
                raise ValueError
            return data
        except (ValueError, URLError, TimeoutError, OSError) as exc:
            raise PayWayError("PayWay is temporarily unavailable") from exc

    @staticmethod
    def timestamp() -> str:
        return datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")

    @staticmethod
    def validate_transaction(tran_id: str) -> None:
        if not re.fullmatch(r"[a-z0-9]{20}", tran_id):
            raise PayWayError("Invalid transaction ID")

    def generate_qr(self, tran_id: str, amount) -> str:
        self.validate_transaction(tran_id)
        expected = usd(amount)
        payload = {
            "req_time": self.timestamp(), "merchant_id": self.merchant_id,
            "tran_id": tran_id, "amount": str(expected), "purchase_type": "purchase",
            "payment_option": "abapay_khqr", "currency": "USD", "lifetime": 10,
        }
        payload["hash"] = self.hash("".join(str(payload.get(k, "")) for k in QR_FIELDS))
        result = self._request("/api/payment-gateway/v1/payments/generate-qr", payload)
        status = result.get("status")
        if not isinstance(status, dict) or str(status.get("code")) not in ("0", "00"):
            raise PayWayError("PayWay did not generate a QR code")
        if result.get("currency") != "USD" or usd(result.get("amount")) != expected:
            raise PayWayError("PayWay QR amount or currency did not match")
        image = result.get("qrImage")
        if not isinstance(image, str) or len(image) > 1_100_000 or not re.fullmatch(r"data:image/png;base64,[A-Za-z0-9+/]+={0,2}", image):
            raise PayWayError("Invalid PayWay QR image")
        try:
            if not base64.b64decode(image.split(",", 1)[1], validate=True).startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError
        except ValueError as exc:
            raise PayWayError("Invalid PayWay QR image") from exc
        return image

    def confirmed(self, tran_id: str, amount) -> bool:
        self.validate_transaction(tran_id)
        expected = usd(amount)
        payload = {"req_time": self.timestamp(), "merchant_id": self.merchant_id, "tran_id": tran_id}
        payload["hash"] = self.hash(payload["req_time"] + self.merchant_id + tran_id)
        result = self._request("/api/payment-gateway/v1/payments/check-transaction-2", payload)
        status = result.get("status")
        if not isinstance(status, dict) or str(status.get("code")) not in ("0", "00"):
            return False
        if status.get("tran_id") != tran_id:
            raise PayWayError("Payment reference did not match")
        data = result.get("data")
        if not isinstance(data, dict) or data.get("payment_status") != "APPROVED" or str(data.get("payment_status_code")) != "0":
            return False
        if data.get("payment_currency") != "USD" or usd(data.get("payment_amount")) != expected:
            raise PayWayError("Payment amount or currency did not match")
        try:
            if Decimal(str(data.get("refund_amount", 0))) != 0:
                raise PayWayError("Payment has been refunded")
        except InvalidOperation as exc:
            raise PayWayError("Invalid refund amount from PayWay") from exc
        return True

"""Temporary merchant-approved PayWay link, not a bank verification API."""
from decimal import Decimal, ROUND_HALF_UP
import hashlib

METHOD = "ABA PayWay Link"
URL = "https://link.payway.com.kh/ABAPAYJz615878F"
RECEIVER = "RORN SARAN"
# Fixed store conversion rate disclosed before checkout. Not a live bank rate.
RATE_KHR_PER_USD = 4050


def is_manual_payway(order):
    return str(order.get("payment_method") or "").strip().casefold() == METHOD.casefold()


def build_manual_payment(total):
    amount = Decimal(str(total))
    if not amount.is_finite() or amount <= 0:
        raise ValueError("PayWay Link requires a positive order total")
    khr = int((amount * RATE_KHR_PER_USD).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    return {
        "provider": METHOD, "collection_mode": "Manual verification", "currency": "KHR",
        "amount": float(amount), "amount_khr": khr, "rate_khr_per_usd": RATE_KHR_PER_USD,
        "payment_url": URL, "receiver": RECEIVER, "payment_status": "Pending",
    }


def bank_reference_key(value):
    normalized = "".join(str(value or "").split()).casefold()
    if not 4 <= len(normalized) <= 100:
        raise ValueError("Enter the actual bank transaction reference (4–100 characters)")
    return "payway-manual:" + hashlib.sha256(normalized.encode()).hexdigest()

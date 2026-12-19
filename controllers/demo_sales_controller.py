from datetime import datetime
from zoneinfo import ZoneInfo


TIME_ZONE = "Asia/Phnom_Penh"
# Synthetic monthly aggregates only: no customer, order, transaction or payment records.
# Amounts are integer USD cents so aggregates stay exact.
MONTH_FIXTURES = (
    (48, 127, 59310),
    (55, 153, 71840),
    (69, 192, 90175),
    (61, 168, 82460),
    (85, 247, 115930),
    (43, 117, 60225),
)


def build_demo_sales(now: datetime | None = None) -> dict:
    zone = ZoneInfo(TIME_ZONE)
    local = now.astimezone(zone) if now is not None else datetime.now(zone)
    current_month = local.year * 12 + local.month - 1
    months = []
    for month_index, (orders, units, sales_cents) in zip(
        range(current_month - 5, current_month + 1), MONTH_FIXTURES
    ):
        year, zero_based_month = divmod(month_index, 12)
        months.append({
            "period": f"{year:04d}-{zero_based_month + 1:02d}",
            "is_current_month": month_index == current_month,
            "orders": orders,
            "units": units,
            "sales_cents": sales_cents,
        })

    return {
        "is_demo": True,
        "currency": "USD",
        "timezone": TIME_ZONE,
        "months": months,
    }

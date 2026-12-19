from datetime import datetime, timezone

from fastapi.testclient import TestClient

from api import security
from app import app
from controllers.demo_sales_controller import build_demo_sales


def test_demo_sales_calendar_uses_phnom_penh_timezone():
    data = build_demo_sales(datetime(2026, 12, 31, 17, 0, tzinfo=timezone.utc))
    assert data["is_demo"] is True
    assert data["timezone"] == "Asia/Phnom_Penh"
    assert data["currency"] == "USD"
    assert [month["period"] for month in data["months"]] == [
        "2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01"
    ]
    assert [month["is_current_month"] for month in data["months"]] == [False] * 5 + [True]
    for month in data["months"]:
        assert month["units"] >= month["orders"] > 0
        assert type(month["sales_cents"]) is int


def test_demo_sales_uses_real_session_role_and_does_not_touch_orders(monkeypatch, mongo_db):
    monkeypatch.setattr(security, "get_db", lambda: mongo_db)
    mongo_db.orders.insert_one({"_id": "live-order", "total": 37.15})
    users = [
        {"_id": "admin", "role_name": "Admin"},
        {"_id": "staff", "role_name": "Staff"},
        {"_id": "customer", "role_name": "Customer"},
        {"_id": "disabled", "role_name": "Admin", "status": "Inactive"},
    ]
    mongo_db.users.insert_many(users)
    auth = lambda user: {"Authorization": f"Bearer {security.create_access_token(user)}"}
    client = TestClient(app)
    url = "/api/reports/demo-sales"
    assert client.get(url).status_code == 401
    assert client.get(url, headers=auth(users[1])).status_code == 403
    assert client.get(url, headers=auth(users[2])).status_code == 403
    assert client.get(url, headers=auth(users[3])).status_code == 401
    response = client.get(url, headers=auth(users[0]))
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["is_demo"] is True
    assert len(response.json()["months"]) == 6
    assert "live-order" not in response.text
    assert list(mongo_db.orders.find()) == [{"_id": "live-order", "total": 37.15}]
    assert client.post(url, headers=auth(users[0])).status_code == 405
    page = client.get("/dashboard/reports/demo-sales")
    assert page.status_code == 200
    assert "ទិន្នន័យគំរូ" in page.text
    assert "demo-sales.js" in page.text
    assert "59310" not in page.text  # Public HTML is a shell, not admin API data.
    assert "/dashboard/reports/demo-sales" in client.get("/dashboard/reports").text

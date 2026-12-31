from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from api import order_api, payment_api, security
from utils.payway_manual import METHOD, URL, build_manual_payment


def test_manual_payway_order_lifecycle(mongo_db, monkeypatch):
    monkeypatch.setattr(order_api, "get_db", lambda: mongo_db)
    monkeypatch.setattr(payment_api, "get_db", lambda: mongo_db)
    monkeypatch.setattr(order_api, "run_in_transaction", lambda fn: fn())
    monkeypatch.setattr(order_api.manager, "broadcast", lambda *a, **k: None)
    monkeypatch.setattr(order_api, "notify_payment_paid", lambda *a, **k: None)
    calls = []
    monkeypatch.setattr(order_api, "dispatch_new_order_notifications", lambda *a, **k: calls.append(1))
    for who, role in [("buyer", "customer"), ("other", "customer"), ("admin", "admin"), ("staff", "staff")]:
        mongo_db.users.insert_one({"_id": who, "role_name": role, "status":"Active"})
    mongo_db.foods.insert_one({"_id":"food1", "name":"Item", "price":5.01, "stock":7, "status":"Active"})
    app = FastAPI()
    app.include_router(order_api.router)
    app.include_router(payment_api.router)

    def optional(authorization: str | None = Header(None)):
        return mongo_db.users.find_one({"_id": authorization}) if authorization else None

    def current(authorization: str | None = Header(None)):
        user = optional(authorization)
        if not user:
            raise HTTPException(401, "Authentication required")
        return user

    app.dependency_overrides[security.get_current_user] = current
    app.dependency_overrides[security.get_optional_user] = optional
    c = TestClient(app)
    buyer = {"Authorization":"buyer"}
    admin = {"Authorization":"admin"}
    data={"user_id":"buyer","customer_name":"Buyer","order_type":"Pickup","pickup_time":"12:00","payment_method":METHOD,
          "payment_status":"Paid","items":[{"food_id":"food1","qty":1}]}
    response = c.post("/api/orders",headers=buyer,json=data)
    assert response.status_code == 200, response.text
    order = response.json()["order"]
    oid = order["id"]
    base = f"/api/orders/{oid}"
    assert order["payment_status"] == "Pending"
    assert order["payment"]["amount_khr"] == 20291
    assert order["payment"]["payment_url"] == URL
    assert "bakong_qr" not in order["payment"]
    assert mongo_db.foods.find_one({"_id":"food1"})["stock"] == 6
    duplicate = c.post("/api/orders",headers=buyer,json=data)
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"]["code"] == "PAYWAY_PENDING_ORDER"
    assert duplicate.json()["detail"]["order_id"] == oid
    assert c.post("/api/orders",headers={"Authorization":"other"},json=data).status_code == 403
    # A changed, unavailable cart must not prevent resuming the earlier order.
    changed = data | {"items":[{"food_id":"missing","qty":1}]}
    assert c.post("/api/orders",headers=buyer,json=changed).json()["detail"]["order_id"] == oid
    assert mongo_db.foods.find_one({"_id":"food1"})["stock"] == 6
    assert not calls
    assert c.get(base).status_code == 401
    assert c.get(base,headers={"Authorization":"other"}).status_code == 403
    assert c.get(base,headers=buyer).status_code == 200
    assert c.post("/api/payments/bakong/check",json={"order_id":oid}).status_code == 409
    assert c.patch(base+"/payment-status",headers=admin,json={"payment_status":"Paid"}).status_code == 409
    assert c.patch(base+"/status",headers=admin,json={"status":"Preparing"}).status_code == 409
    assert c.patch(base+"/cancel",headers=buyer).status_code == 409
    payload={"bank_reference":"TEST-REF-001","received_khr":20291,"bank_receipt_verified":True}
    path=base+"/payway-manual-confirm"
    assert c.post(path,headers=buyer,json=payload).status_code == 403
    assert c.post(path,headers={"Authorization":"staff"},json=payload).status_code == 403
    assert c.post(path,headers=admin,json=payload|{"received_khr":20290}).status_code == 400
    assert c.post(path,headers=admin,json=payload|{"bank_receipt_verified":False}).status_code == 400
    assert c.post(path,headers=admin,json=payload).json()["order"]["payment_status"] == "Paid"
    assert c.post(path,headers=admin,json=payload).status_code == 200
    assert len(calls) == 1
    second = c.post("/api/orders",headers=buyer,json=data).json()["order"]
    second_path=f"/api/orders/{second['id']}"
    assert c.post(second_path+"/payway-manual-confirm",headers=admin,json=payload).status_code == 409
    assert c.post(second_path+"/payway-manual-cancel",headers=admin,json={"no_payment_verified":True}).json()["order"]["payment_status"] == "Cancelled"
    assert mongo_db.foods.find_one({"_id":"food1"})["stock"] == 6
    assert c.post(base+"/payway-manual-cancel",headers=admin,json={"no_payment_verified":True}).status_code == 409


def test_amount_is_locked_as_riel():
    assert build_manual_payment(18.26)["amount_khr"] == 73953

from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from api import customer_api, security


def test_unverified_topup_never_credits_wallet(mongo_db, monkeypatch):
    mongo_db.users.insert_many([
        {"_id":"user", "role_name":"customer", "wallet_balance":2.0},
        {"_id":"admin", "role_name":"admin", "wallet_balance":0},
    ])
    monkeypatch.setattr(customer_api, "get_db", lambda: mongo_db)
    app = FastAPI()
    app.include_router(customer_api.router)
    def auth(authorization: str | None = Header(None)):
        user = mongo_db.users.find_one({"_id":authorization})
        if not user:
            raise HTTPException(401)
        return user
    app.dependency_overrides[security.get_current_user] = auth
    c = TestClient(app)
    for role in ("user","admin"):
        result = c.post("/api/users/user/wallet/top-up", headers={"Authorization":role}, json={"amount":100})
        assert result.status_code == 503
    assert mongo_db.users.find_one({"_id":"user"})["wallet_balance"] == 2.0
    assert mongo_db.wallet_transactions.count_documents({}) == 0


def test_points_redemption_and_pass_keep_ledger(mongo_db, monkeypatch):
    mongo_db.users.insert_one({"_id":"user", "role_name":"customer", "wallet_balance":8.0, "loyalty_points":100})
    monkeypatch.setattr(customer_api, "get_db", lambda: mongo_db)
    transactions = []
    def transaction(fn):
        transactions.append(1)
        return fn()
    monkeypatch.setattr(customer_api, "run_in_transaction", transaction)
    customer_api.redeem_points("user", customer_api.PointsRedeemRequest(points=100))
    assert mongo_db.users.find_one({"_id":"user"})["wallet_balance"] == 9.0
    customer_api.buy_free_delivery_pass("user")
    assert mongo_db.users.find_one({"_id":"user"})["wallet_balance"] == 4.0
    assert len(transactions) == 2
    assert mongo_db.wallet_transactions.count_documents({"user_id":"user"}) == 2

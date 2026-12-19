from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from api.security import get_current_user
from controllers.catalog_preview import render_catalog_preview
from routes import admin


def test_draft_edits_are_private_and_persist(monkeypatch, mongo_db):
    monkeypatch.setattr(admin, "get_db", lambda: mongo_db)
    mongo_db.foods.insert_one({"_id": "existing", "stock": 2, "price": 420})
    app = FastAPI()
    app.include_router(admin.router)
    def viewer(authorization: str | None = Header(default=None)):
        if not authorization:
            raise HTTPException(status_code=401)
        return {"role_name": authorization.removeprefix("Bearer ")}
    app.dependency_overrides[get_current_user] = viewer
    client = TestClient(app)
    path = "/api/admin/catalog-drafts"
    root = {"Authorization": "Bearer admin"}
    cust = {"Authorization": "Bearer customer"}
    assert client.get(path).status_code == 401
    assert client.get(path, headers=cust).status_code == 403
    groups = client.get(path, headers=root).json()["groups"]
    rows = [row for group in groups for row in group["items"]]
    assert len(rows) == len({row["sku"] for row in rows}) == 343
    assert all(row["stock_on_hand"] is None and row["price_usd"] is None and
               1 <= row["sample_stock"] <= 20 and row["seller"] == "K&C Store" and
               not row["checkout_enabled"] and row["status"] == "draft" for row in rows)
    url = path + "/" + rows[0]["sku"]
    data = {"name": "Private stock test", "stock_on_hand": 9, "price_usd": 1.45}
    assert client.put(url, json=data).status_code == 401
    assert client.put(url, json=data, headers=cust).status_code == 403
    assert client.put(path + "/missing", json=data, headers=root).status_code == 404
    for invalid in ({"stock_on_hand": -1}, {"stock_on_hand": 1.2}, {"price_usd": 1.234}, {"checkout_enabled": True}):
        assert client.put(url, json=data | invalid, headers=root).status_code == 422
    assert client.put(url, json=data, headers=root).json()["item"] == data
    saved = client.get(path, headers=root).json()["groups"][0]["items"][0]
    assert all(saved[key] == value for key, value in data.items())
    assert saved["sample_stock"] == 1 and not saved["checkout_enabled"]
    assert client.get(path, headers=root).json()["groups"][0]["items"][1] == rows[1]
    assert mongo_db.foods.find_one({"_id": "existing"}) == {"_id": "existing", "stock": 2, "price": 420}
    assert mongo_db.foods.count_documents({}) == 1
    public = render_catalog_preview()
    assert data["name"] not in public and "sample_stock" not in public
    data["stock_on_hand"] = None
    assert client.put(url, json=data, headers=root).json()["item"]["stock_on_hand"] is None

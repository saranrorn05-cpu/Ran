from fastapi import FastAPI, Header, HTTPException
from fastapi.testclient import TestClient
from api import food_api, order_api
from api.security import get_current_user
from routes import admin, customer


def test_admin_publishes_one_ready_product_without_duplicates(monkeypatch, mongo_db):
    for module in (admin, customer, food_api, order_api):
        monkeypatch.setattr(module, "get_db", lambda: mongo_db)
    mongo_db.foods.insert_one({"_id":"existing", "name":"Old", "status":"Active", "price":420, "stock":2})
    mongo_db.categories.insert_one({"_id":"plants","name":"Plants","status":"Active"})
    app = FastAPI()
    for router in (admin.router, customer.router, food_api.foods_router):
        app.include_router(router)
    def person(authorization: str | None = Header(default=None)):
        if not authorization:
            raise HTTPException(401)
        return {"role_name":authorization}
    app.dependency_overrides[get_current_user] = person
    c=TestClient(app)
    admin_header = {"Authorization":"admin"}
    api="/api/admin/catalog-drafts"
    target=api+"/DRAFT-PAPAYA-SEEDLING/publish"
    payload={"name":"Fresh papaya test", "price_usd":2.5, "stock_on_hand":12, "category_id":"plants",
             "unit_type":"plant", "confirm_publish":True}
    assert c.post(target,json=payload).status_code==401
    assert c.post(target,json=payload,headers={"Authorization":"staff"}).status_code==403
    for bad in ({"stock_on_hand":0},{"stock_on_hand":None},{"price_usd":0},{"confirm_publish":False},{"name":"Old"},
                {"category_id":"missing"},{"price_usd":2.333}):
        assert c.post(target,json=payload|bad,headers=admin_header).status_code in (409,422)
    assert mongo_db.foods.count_documents({})==1
    before=c.get('/catalog-preview').text
    assert before.count('data-sale')==1 and before.count('data-preview')==343
    published=c.post(target,json=payload,headers=admin_header)
    assert published.status_code==200
    id=published.json()["food"]["id"]
    assert mongo_db.foods.count_documents({})==2
    assert c.post(target,json=payload,headers=admin_header).status_code==409
    actual=order_api.find_food_by_id(id)
    assert actual["stock"]==12 and actual["price"]==2.5 and actual["status"]=="Active"
    assert not actual["image"] and not actual["variations"]
    assert {row["name"] for row in c.get('/api/foods').json()["foods"]}=={"Old","Fresh papaya test"}
    after=c.get('/catalog-preview').text
    assert after.count('data-sale')==2 and after.count('data-preview')==342
    assert after.count("Fresh papaya test")==1
    assert sum(len(x["items"]) for x in c.get(api,headers=admin_header).json()["groups"])==342
    assert mongo_db.foods.find_one({"_id":"existing"})["stock"]==2

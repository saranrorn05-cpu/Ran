from copy import deepcopy
from types import SimpleNamespace

from fastapi.testclient import TestClient
from fastapi import FastAPI

from api import food_api


def test_equipment_correction_only_applies_to_the_exact_new_records():
    row = {"_id": "66de5842958d41f6b106a89f1ad49611",
           "category_id": "5dd4673bc37b442e896650830963f88c",
           "price": 6, "stock": 50, "status": "Active", "unit_type": "kg",
           "rating": 5.0, "review_count": 0, "variations": food_api.DEFAULT_VARIATIONS,
           "addons": food_api.DEFAULT_ADDONS}
    other = {**row, "_id": "another_existing_item"}
    edited = {**row, "unit_type": "ម៉ែត្រ", "addons": [{"name": "Custom", "price": 2}],
              "review_count": 4, "rating": 4.7}
    result = food_api._food_with_default_options(deepcopy(row))
    assert result["unit_type"] == "គ្រឿង"
    assert (result["price"], result["stock"], result["status"]) == (6, 50, "Active")
    assert (result["variations"], result["addons"], result["rating"]) == ([], [], 0.0)
    assert food_api._food_with_default_options(deepcopy(other)) == other
    edited_result = food_api._food_with_default_options(deepcopy(edited))
    assert (edited_result["unit_type"], edited_result["addons"], edited_result["rating"]) == (
        edited["unit_type"], edited["addons"], edited["rating"])


def test_admin_can_create_and_update_equipment_unit(mongo_db, monkeypatch):
    monkeypatch.setattr(food_api, "get_db", lambda: mongo_db)
    app = FastAPI()
    app.include_router(food_api.foods_router)
    app.dependency_overrides[food_api.require_management] = lambda: SimpleNamespace(role="admin")
    client = TestClient(app)
    response = client.post("/api/foods", data={"category_id": "cat_supplies", "name": "Test tool",
                                              "stock": 50, "price": 6})
    assert response.status_code == 200
    doc = response.json()["food"]
    assert (doc["unit_type"], doc["variations"], doc["addons"]) == ("គ្រឿង", [], [])
    update = client.put(f"/api/foods/{doc['id']}", data={"unit_type": "ម៉ែត្រ", "addons_json": "[]"})
    assert update.status_code == 200
    result = update.json()["food"]
    assert (result["stock"], result["price"], result["unit_type"], result["addons"]) == (50, 6, "ម៉ែត្រ", [])
    food = client.post("/api/foods", data={"category_id": "cat2", "name": "Restaurant item",
                                          "stock": 50, "price": 6}).json()["food"]
    assert (food["unit_type"], food["addons"]) == ("kg", food_api.DEFAULT_ADDONS)



def test_equipment_photo_recovery_preserves_custom_photos_and_stock(tmp_path, monkeypatch):
    monkeypatch.setattr(food_api, "UPLOADS_DIR", tmp_path)
    stored_name = "379c245b-a148-4dd6-96c9-9a251cebf55d.jpg"
    row = {"_id": "96ddc5947c0c4485802a7d94ef5d06d1", "status": "Active",
           "image": f"/uploads/{stored_name}", "stock": 50, "price": 0.05}
    restored = deepcopy(row)
    food_api._show_equipment_reference(restored)
    assert restored["image"].startswith("https://upload.wikimedia.org/")
    assert "Ekartha" in restored["detail"] and "CC BY-SA 4.0" in restored["detail"]
    assert (restored["stock"], restored["price"]) == (row["stock"], row["price"])
    for untouched in ({**row, "image": "/uploads/shop-new.jpg"},
                      {**row, "status": "Inactive"}, {**row, "_id": "another_item"}):
        old = deepcopy(untouched)
        food_api._show_equipment_reference(untouched)
        assert untouched == old
    (tmp_path / stored_name).touch()
    existing = deepcopy(row)
    food_api._show_equipment_reference(existing)
    assert existing == row

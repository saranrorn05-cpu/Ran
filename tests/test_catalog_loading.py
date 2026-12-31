from unittest.mock import patch

from api import food_api


def test_catalog_reads_categories_in_one_batch(mongo_db, monkeypatch):
    monkeypatch.setattr(food_api, "get_db", lambda: mongo_db)
    mongo_db.categories.insert_many([
        {"_id": "one", "name": "Food"},
        {"_id": "two", "name": "Seeds"},
    ])
    mongo_db.foods.insert_many([
        {"_id": "a", "name": "A", "category_id": "one", "status": "Active", "price": 5, "stock": 3},
        {"_id": "b", "name": "B", "category_id": "two", "status": "Active", "price": 9, "stock": 10},
        {"_id": "c", "name": "C", "category_id": "missing", "status": "Active", "price": 3, "stock": 0},
        {"_id": "d", "name": "D", "category_id": "two", "status": "Draft", "price": 1, "stock": 5},
    ])
    with patch.object(mongo_db.categories, "find", wraps=mongo_db.categories.find) as find:
        result = food_api.list_foods()
        assert {row["id"]: row["category_name"] for row in result["foods"]} == {
            "a": "Food", "b": "Seeds", "c": "",
        }
        assert find.call_count == 1

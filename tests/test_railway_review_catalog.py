import mongomock
import pytest

from database.restore_preview_catalog import bootstrap_railway_review_catalog


def test_railway_catalog_is_opt_in_and_one_time():
    db = mongomock.MongoClient().railway
    with pytest.raises(ValueError):
        bootstrap_railway_review_catalog(db, requested_project="a", running_project="b")
    assert db.foods.count_documents({}) == 0
    result = bootstrap_railway_review_catalog(db, requested_project="a", running_project="a")
    assert result["new_products"] == 57 and result["new_categories"] == 9
    assert db.foods.count_documents({"status": "Active"}) == 57
    db.foods.delete_one({"_id": "food1"})
    assert bootstrap_railway_review_catalog(db, requested_project="a", running_project="a") == {"status": "already_imported"}
    assert db.foods.count_documents({}) == 56


def test_railway_catalog_never_overwrites_existing_data():
    db = mongomock.MongoClient().railway
    db.foods.insert_one({"_id": "food1", "name": "Custom", "price": 28, "stock": 1})
    assert bootstrap_railway_review_catalog(db, requested_project="a", running_project="a") == {"status": "not_empty"}
    assert db.foods.find_one()["price"] == 28
    assert db.foods.count_documents({}) == 1

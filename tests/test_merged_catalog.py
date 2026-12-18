from pathlib import Path
import unittest

from database.restore_preview_catalog import catalog, restore


class Collection:
    def __init__(self, rows=()):
        self.rows = {row["_id"]: row.copy() for row in rows}

    def find_one(self, query):
        return self.rows.get(query["_id"])

    def update_one(self, query, update, *, upsert=False):
        key = query["_id"]
        if key in self.rows:
            self.rows[key].update(update.get("$set", {}))
        elif upsert:
            self.rows[key] = {**query, **update["$setOnInsert"]}


class Database:
    def __init__(self, name):
        self.name = name
        self.categories = Collection()
        self.foods = Collection([
            {"_id": "food2", "name": "Classic Beef Burger", "category_id": "cat2",
             "price": 7.99, "stock": 11, "status": "Inactive", "image": ""},
            {"_id": "food6", "name": "Chicken Burger", "category_id": "cat2",
             "price": 5.91, "stock": 9, "status": "Active", "image": "/uploads/my-chicken.webp"},
        ])


class CatalogRestoreTests(unittest.TestCase):
    def test_catalog_has_57_valid_image_paths(self):
        _, products = catalog()
        tree = Path(__file__).resolve().parents[1]
        self.assertEqual(len(products), 57)
        for record in products:
            with self.subTest(item=record["id"]):
                self.assertTrue((tree / record["image"].lstrip("/")).is_file())

    def test_restoration_keeps_existing_prices_stock_status_and_custom_photos(self):
        db = Database("active_store")
        self.assertEqual(restore(db), {"new_categories": 9, "new_products": 55, "photo_fixes": 1})
        self.assertEqual(len(db.foods.rows), 2)
        restore(db, apply=True)
        self.assertEqual(len(db.foods.rows), 57)
        self.assertEqual(db.foods.rows["food1"]["status"], "Inactive")
        self.assertEqual(db.foods.rows["food2"]["image"], "/static/images/menu/food2.webp")
        self.assertEqual((db.foods.rows["food2"]["price"], db.foods.rows["food2"]["stock"], db.foods.rows["food2"]["status"]), (7.99, 11, "Inactive"))
        self.assertEqual(db.foods.rows["food6"]["image"], "/uploads/my-chicken.webp")
        self.assertFalse(any(restore(db).values()))

    def test_activate_samples_only_in_review_database(self):
        with self.assertRaises(ValueError):
            restore(Database("active_store"), apply=True, activate_samples=True)
        db = Database("kc_store_local_review")
        restore(db, apply=True, activate_samples=True)
        self.assertEqual(db.foods.rows["food1"]["status"], "Active")


if __name__ == "__main__":
    unittest.main()

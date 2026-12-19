"""Import the 57 review catalog records without resetting MySQL."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


def catalog():
    data = json.loads(Path(__file__).with_name("preview_catalog.json").read_text(encoding="utf-8"))
    categories = data["categories"]
    products = data["foods"]
    assert len(products) == len({row["id"] for row in products}) == 57
    assert all(row["category_id"] in {category["id"] for category in categories} for row in products)
    return categories, products


def restore(db, *, apply=False, activate_samples=False):
    if activate_samples and db.name not in {"kc_store_local_review", "kc_store_preview"}:
        raise ValueError("Only an isolated review database may publish sample entries.")
    return _restore_catalog(db, apply=apply, activate_samples=activate_samples)


def _restore_catalog(db, *, apply=False, activate_samples=False):
    categories, products = catalog()
    result = dict(new_categories=0, new_products=0, photo_fixes=0)
    for entry in categories:
        query = {"_id": entry["id"]}
        if db.categories.find_one(query) is None:
            result["new_categories"] += 1
            if apply:
                db.categories.update_one(query, {"$setOnInsert": {"name": entry["name"], "status": "Active"}}, upsert=True)
    for entry in products:
        query = {"_id": entry["id"]}
        current = db.foods.find_one(query)
        if current is None:
            result["new_products"] += 1
            if apply:
                data = {key: value for key, value in entry.items() if key not in {"id", "prior_reference_image"}}
                data.update(status="Active" if activate_samples else "Inactive", reference_photo=True)
                db.foods.update_one(query, {"$setOnInsert": data}, upsert=True)
            continue
        if current.get("name") != entry["name"] or current.get("category_id") != entry["category_id"]:
            continue
        previous = current.get("image")
        safe_fixes = {None, "", "/static/images/catalog/placeholder.svg", entry["prior_reference_image"]}
        if previous != entry["image"] and previous in safe_fixes:
            result["photo_fixes"] += 1
            if apply:
                db.foods.update_one(query, {"$set": {"image": entry["image"], "reference_photo": True}})
    return result


def bootstrap_railway_review_catalog(db, *, requested_project: str, running_project: str):
    """Run inside a DB transaction, once, for an explicitly selected empty Railway catalog."""
    if not requested_project or running_project != requested_project or db.name != "railway":
        raise ValueError("Railway review catalog is not enabled for this database")
    marker = {"_id": "kc_review_catalog_import_v1"}
    if db.settings.find_one(marker):
        return {"status": "already_imported"}
    if db.foods.count_documents({}) or db.categories.count_documents({}) or db.orders.count_documents({}):
        return {"status": "not_empty"}
    result = _restore_catalog(db, apply=True, activate_samples=True)
    db.settings.update_one(marker, {"$setOnInsert": {"applied": True}}, upsert=True)
    return {"status": "imported", **result}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Apply non-destructive catalog changes")
    parser.add_argument("--activate-samples", action="store_true", help="Publish new sample records only in an isolated review database")
    args = parser.parse_args()
    from database.database import get_db, run_in_transaction
    db = get_db()

    def operation():
        return restore(db, apply=args.apply, activate_samples=args.activate_samples)

    result = run_in_transaction(operation) if args.apply else operation()
    print("CATALOG_APPLIED" if args.apply else "CATALOG_PREVIEW_ONLY", json.dumps(result))


if __name__ == "__main__":
    main()

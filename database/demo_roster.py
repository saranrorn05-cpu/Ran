"""Disabled sample users for the selected Railway demo storefront."""
from __future__ import annotations

from database.database import now_iso


DEMO_GROUPS = (
    ("seller", "Seller", "អ្នកលក់", 8),
    ("manager", "Farm Manager", "អ្នកគ្រប់គ្រងកសិដ្ឋាន", 4),
    ("driver", "Delivery Staff", "អ្នកដឹកជញ្ជូន", 7),
    ("restaurant", "Restaurant Owner", "ម្ចាស់ភោជនីយដ្ឋាន", 1),
)
MARKER = "kc_demo_roster_import_v1"


def bootstrap_demo_roster(db, *, requested_project: str, running_project: str):
    """Run once in a transaction; never modify existing accounts."""
    if not requested_project or requested_project != running_project or db.name != "railway":
        raise ValueError("Demo roster is not enabled for this database")
    if db.settings.find_one({"_id": MARKER}):
        return {"status": "already_imported"}
    count = 0
    now = now_iso()
    for slug, role, label, amount in DEMO_GROUPS:
        for number in range(1, amount + 1):
            n = f"{number:02}"
            row_id = f"kc_demo_{slug}_{n}"
            email = f"{slug}{n}@kc-store.example.invalid"
            if db.users.find_one({"$or": [{"_id": row_id}, {"email": email}]}):
                raise ValueError("Demo roster identity already exists; no existing record was overwritten")
            metadata = {}
            if slug == "seller":
                burger = number <= 4
                label = "អ្នកលក់ Burger" if burger else "អ្នកលក់កសិកម្ម"
                metadata = {"store_name": f"ហាង {'Burger' if burger else 'កសិកម្ម'} គំរូ {n}",
                            "seller_category": "burger" if burger else "agriculture"}
            db.users.insert_one({
                "_id": row_id, "email": email, "name": f"គំរូ · {label} {n}",
                "role_name": role, "status": "Inactive", "demo_only": True,
                "created_at": now, "phone": "", **metadata,
            })
            count += 1
    db.settings.insert_one({"_id": MARKER, "applied": True, "count": count})
    return {"status": "imported", "count": count}

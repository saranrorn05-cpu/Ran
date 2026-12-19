from collections import Counter

import mongomock
import pytest

from database.demo_roster import bootstrap_demo_roster


def test_roster_is_disabled_as_demo_and_repeat_safe():
    db = mongomock.MongoClient().railway
    existing = {"_id": "real-1", "name": "Existing", "email": "existing@example.org", "role_name": "Admin", "status": "Active"}
    db.users.insert_one(existing)
    db.orders.insert_one({"_id": "order-1"})
    settings = dict(requested_project="allowed", running_project="allowed")
    assert bootstrap_demo_roster(db, **settings) == {"status": "imported", "count": 20}
    rows = list(db.users.find({"demo_only": True}))
    assert Counter(u["role_name"] for u in rows) == {"Seller":8,"Farm Manager":4,"Delivery Staff":7,"Restaurant Owner":1}
    assert all(u["status"]=="Inactive" and "password" not in u and u["email"].endswith(".invalid") for u in rows)
    assert db.users.find_one({"_id":"real-1"}) == existing
    assert db.orders.count_documents({}) == 1
    db.users.delete_one({"_id": rows[0]["_id"]})
    assert bootstrap_demo_roster(db, **settings) == {"status": "already_imported"}
    assert db.users.count_documents({"demo_only": True}) == 19


@pytest.mark.parametrize("name,requested,running",[("railway","allowed","wrong"),("local","allowed","allowed"),("railway","","")])
def test_roster_is_limited_to_one_target(name,requested,running):
    db=mongomock.MongoClient()[name]
    with pytest.raises(ValueError):
        bootstrap_demo_roster(db,requested_project=requested,running_project=running)
    assert db.users.count_documents({})==0

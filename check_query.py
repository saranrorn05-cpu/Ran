from database.database import get_db
db = get_db()

query = {
    "$or": [
        {"driver_id": "test_id"},
        {"delivery_driver_id": "test_id"},
        {
            "status": {"$in": ["Pending", "Confirmed", "Preparing", "Ready", "Out for Delivery"]},
            "driver_id": {"$in": [None, "", False]}
        }
    ]
}

docs = list(db.orders.find(query))
print(f'Query returned {len(docs)} docs')
for d in docs:
    print(d.get('order_code'), d.get('status'), repr(d.get('driver_id')))

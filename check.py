from database.database import get_db
db = get_db()
docs = list(db.orders.find())
print(f'Total orders in db: {len(docs)}')
for d in docs:
    print(d.get('order_code'), d.get('status'), repr(d.get('driver_id')))

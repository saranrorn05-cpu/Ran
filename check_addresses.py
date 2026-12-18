import sys
import io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

from database.database import get_db
db = get_db()

print("Orders with map urls or specific address:")
for d in db.orders.find().limit(20):
    print(f"{d.get('order_code')} addr: {d.get('address')} map_url: {d.get('delivery_map_url')}")

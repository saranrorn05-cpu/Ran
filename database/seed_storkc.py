import sys
from pathlib import Path

# Add project root to sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))
sys.stdout.reconfigure(encoding='utf-8')

from database.database import get_db, now_iso

def activate_food_and_agri():
    db = get_db()
    print("Database:", db.name)

    # 1. Ensure Food Categories are Active and have Khmer names
    food_categories = [
        {"_id": "cat1", "name": "ភីហ្សា (Pizza)", "status": "Active", "description": "ភីហ្សាក្តៅៗ ឈីសច្រើន"},
        {"_id": "cat2", "name": "ប៊ឺហ្គឺ (Burgers)", "status": "Active", "description": "ប៊ឺហ្គឺសាច់គោអូស្ត្រាលី និងសាច់មាន់"},
        {"_id": "cat3", "name": "បាយ & មី (Asian Bowls)", "status": "Active", "description": "បាយឆា ឡុកឡាក់ និងមីហឹរ"},
        {"_id": "cat4", "name": "ភេសជ្ជៈ (Drinks)", "status": "Active", "description": "តែ ទឹកផ្លែឈើស្រស់ និងកាហ្វេ"},
    ]
    for c in food_categories:
        db.categories.update_one({"_id": c["_id"]}, {"$set": c}, upsert=True)

    # 2. Ensure Agricultural Categories are Active
    agri_categories = [
        {"_id": "cat_fert", "name": "ជីកសិកម្ម", "status": "Active", "description": "ជីគីមី NPK ជីអ៊ុយរ៉េ និងជីធម្មជាតិកំប៉ុស្ត"},
        {"_id": "cat_pest", "name": "ថ្នាំកសិកម្ម", "status": "Active", "description": "ថ្នាំកម្ចាត់ដង្កូវ ផ្សិត និងស្មៅ"},
        {"_id": "cat_seed", "name": "ពូជដំណាំ", "status": "Active", "description": "គ្រាប់ពូជស្រូវផ្ការំដួល ពោត និងបន្លែ"},
        {"_id": "cat_live", "name": "ពូជសត្វចិញ្ចឹម", "status": "Active", "description": "កូនមាន់ កូនទា និងកូនជ្រូកពូជ"},
    ]
    for c in agri_categories:
        db.categories.update_one({"_id": c["_id"]}, {"$set": c}, upsert=True)

    # 3. Activate food items and set unit_type
    food_units = {
        "cat1": "ចាន",     # Pizza
        "cat2": "ប្រអប់",   # Burger
        "cat3": "ចាន",     # Rice / Noodles
        "cat4": "កែវ",     # Drinks
    }
    for cat_id, unit in food_units.items():
        db.foods.update_many(
            {"category_id": cat_id},
            {"$set": {"status": "Active", "unit_type": unit, "delivery_time": "15-30 នាទី"}}
        )

    # 4. Ensure Banners in db.banners
    banners = [
        {
            "_id": "banner_food",
            "title": "ប្រូម៉ូសិនអាហារឆ្ងាញ់ៗ ដឹកជូនដល់កន្លែង",
            "subtitle": "កម្ម៉ង់ម្ហូប និងភេសជ្ជៈស្រស់ៗ ក្តៅៗ ដឹកជញ្ជូនរហ័សទាន់ចិត្ត",
            "image": "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&auto=format&fit=crop&q=80",
            "image_url": "https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&auto=format&fit=crop&q=80",
            "button_text": "កម្ម៉ង់ឥឡូវនេះ",
            "button_link": "/#menu",
            "status": "Active",
            "order": 1,
            "created_at": now_iso(),
        },
        {
            "_id": "banner_agri",
            "title": "Stor K&C - ដៃគូកសិករខ្មែរ (ពូជ & ជីគុណភាពខ្ពស់)",
            "subtitle": "ផ្គត់ផ្គង់ជី ថ្នាំ ពូជដំណាំ និងពូជសត្វស្តង់ដារ រួមជាមួយមេរៀនកសិកម្ម",
            "image": "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1200&auto=format&fit=crop&q=80",
            "image_url": "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1200&auto=format&fit=crop&q=80",
            "button_text": "មើលបច្ចេកទេស",
            "button_link": "/guides.html",
            "status": "Active",
            "order": 2,
            "created_at": now_iso(),
        }
    ]
    for b in banners:
        db.banners.update_one({"_id": b["_id"]}, {"$set": b}, upsert=True)

    print("Activated all food items & categories, agri items & categories, and seeded banners.")

if __name__ == "__main__":
    activate_food_and_agri()

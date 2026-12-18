"""Optional K&C Stor demo catalog. Never reset existing inventory or accounts."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

PLACEHOLDER = "/static/images/catalog/placeholder.svg"
DUCK = "/static/images/catalog/muscovy-duckling.webp"
# Counts, prices, and lead times are examples only, not seller inventory.
PRODUCTS = (
    ("maize", "cat_seed", "គ្រាប់ពូជពោតផ្អែម", 4.50, 60, "កញ្ចប់", "គ្រាប់ពូជសម្រាប់ដាំពោតផ្អែម។ សួរអ្នកលក់អំពីទម្ងន់ក្នុងកញ្ចប់។", "/static/images/catalog/maize.webp"),
    ("mung", "cat_seed", "គ្រាប់ពូជសណ្ដែកបាយ", 3.00, 45, "កញ្ចប់", "ពូជសណ្ដែកបាយសម្រាប់ដាំជាដំណាំប្ដូរវេន។", "/static/images/catalog/mung.webp"),
    ("cucumber", "cat_seed", "គ្រាប់ពូជត្រសក់", 2.25, 85, "កញ្ចប់", "ពូជត្រសក់សម្រាប់សួនបន្លែ។ ជ្រើសរើសរដូវដាំតាមតំបន់។", "/static/images/catalog/cucumber.webp"),
    ("pumpkin", "cat_seed", "គ្រាប់ពូជល្ពៅ", 2.75, 52, "កញ្ចប់", "ពូជល្ពៅសម្រាប់ដាំលើដីរាប។ ទុកចន្លោះគ្រប់គ្រាន់សម្រាប់វល្លិ។", "/static/images/catalog/pumpkin.webp"),
    ("tomato", "cat_seed", "គ្រាប់ពូជប៉េងប៉ោះ", 3.50, 70, "កញ្ចប់", "ពូជប៉េងប៉ោះសម្រាប់បណ្ដុះកូនមុនផ្ទេរទៅរងដាំ។", "/static/images/catalog/tomato.webp"),
    ("watermelon", "cat_seed", "គ្រាប់ពូជឪឡឹក", 4.75, 40, "កញ្ចប់", "ពូជឪឡឹកសម្រាប់រងដាំដែលបង្ហូរទឹកបានល្អ។", "/static/images/catalog/watermelon.webp"),
    ("chicks", "cat_live", "កូនមាន់ពូជសាច់", 2.80, 100, "ក្បាល", "សួរអ្នកលក់អំពីអាយុ ប្រភពពូជ និងកំណត់ត្រាសុខភាព។", "/static/images/catalog/chicks.webp"),
    ("duck", "cat_live", "កូនទាកាប៉ាពូជសាច់", 3.80, 80, "ក្បាល", "កូនទាកាប៉ាសម្រាប់ចិញ្ចឹម។ រូបថតគំរូមិនមែនសត្វក្នុងស្តុកផ្ទាល់ទេ។", DUCK),
    ("piglet", "cat_live", "កូនជ្រូកពូជសាច់", 82.00, 18, "ក្បាល", "សួរអំពីទម្ងន់ ប្រវត្តិសុខភាព និងលក្ខខណ្ឌដឹកជញ្ជូន។", "/static/images/catalog/piglet.webp"),
    ("calf", "cat_live", "កូនគោពូជសាច់", 375.00, 7, "ក្បាល", "សូមពិនិត្យសុខភាព និងឯកសារប្រភពសត្វមុនទិញ។", "/static/images/catalog/calf.webp"),
    ("buffalo", "cat_live", "កូនក្របី", 420.00, 5, "ក្បាល", "កូនក្របីសម្រាប់ចិញ្ចឹម។ អាយុ និងទម្ងន់ត្រូវផ្ទៀងផ្ទាត់ជាមួយអ្នកលក់។", "/static/images/catalog/buffalo.webp"),
    ("goat", "cat_live", "កូនពពែពូជសាច់", 75.00, 16, "ក្បាល", "សួរអំពីប្រភពពូជ អាយុ និងកំណត់ត្រាសុខភាព។", "/static/images/catalog/goat.webp"),
    ("shrimp", "cat_aqua", "កូនបង្គាពូជ", 8.50, 24, "កញ្ចប់", "សួរអំពីចំនួនក្នុងកញ្ចប់ ប្រភេទបង្គា និងលក្ខខណ្ឌទឹក។ រូបយោងបង្ហាញបង្គាពេញវ័យ។", "/static/images/catalog/shrimp.webp"),
    ("prawn", "cat_aqua", "កូនបង្កងទឹកសាប", 12.00, 18, "កញ្ចប់", "កូនបង្កងសម្រាប់ស្រះទឹកសាប។ ផ្ទៀងផ្ទាត់ប្រភព និងការដឹកជញ្ជូនជាមួយអ្នកលក់។", "/static/images/catalog/prawn.webp"),
)
CATEGORIES = {"cat_seed": "ពូជដំណាំ", "cat_live": "ពូជសត្វ/សត្វចិញ្ចឹម", "cat_aqua": "ពូជវារីសត្វ"}

def build_demo_catalog(db, now):
    for key, name in CATEGORIES.items():
        db.categories.update_one({"_id": key}, {"$setOnInsert": {
            "name": name, "status": "Active", "created_at": now
        }}, upsert=True)
    new = 0
    for key, category, name, price, stock, unit, details, image in PRODUCTS:
        result = db.foods.update_one({"_id": "demo_agri_" + key}, {"$setOnInsert": {
            "category_id": category, "name": name, "price": price, "stock": stock,
            "unit_type": unit, "description": "ទំនិញគំរូ · " + details, "detail": details,
            "image": image, "status": "Active", "demo_catalog": True, "created_at": now,
        }}, upsert=True)
        new += result.upserted_id is not None
    return new

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply-demo", action="store_true", help="Insert sample rows into a local demo DB only.")
    options = parser.parse_args()
    if not options.apply_demo:
        for _, _, name, price, stock, unit, *_ in PRODUCTS:
            print(f"{name}: {stock} {unit} · USD {price:.2f}")
    else:
        from database.database import get_db, now_iso
        print(f"Added {build_demo_catalog(get_db(), now_iso())} new demo products.")

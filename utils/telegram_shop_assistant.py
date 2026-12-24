"""Read-only bilingual shop assistant for Telegram private chats.

No customer/order records, external model API, or inventory writes.
"""
from __future__ import annotations
import html
import json
import math
import re
import threading
import time
import unicodedata
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

from database.database import get_db

CATALOG_JS = Path(__file__).resolve().parents[1] / "static/js/customer/store-language.js"
LOCK = threading.Lock()
_cached_at = 0.0
_cached_rows = []

def normalize(value):
    return re.sub(r"[\s\u200b-\u200d\ufeff]+", " ", unicodedata.normalize("NFKC", str(value or "")).casefold()).strip()

@lru_cache(maxsize=1)
def translations():
    try:
        match = re.search(r"const PRODUCT_PAIRS = (\[[\s\S]*?\]);", CATALOG_JS.read_text(encoding="utf-8"))
        return {normalize(km): en for km, en in json.loads(match.group(1))} if match else {}
    except (OSError, ValueError, TypeError):
        return {}

def public_catalog():
    global _cached_rows, _cached_at
    with LOCK:
        if time.monotonic() - _cached_at < 10:
            return _cached_rows
        rows = []
        names = translations()
        for row in get_db().foods.find({"status": "Active"}):
            if row.get("status") != "Active":
                continue
            name = str(row.get("name") or "").strip()
            ident = str(row.get("_id") or row.get("id") or "")
            if not name or not ident:
                continue
            try:
                price = float(row.get("price"))
                stock = int(row.get("stock"))
                if not math.isfinite(price) or price < 0 or stock < 0:
                    continue
            except (ValueError, TypeError, OverflowError):
                continue
            rows.append({"id": ident, "name": name,
                         "en": str(row.get("name_en") or row.get("english_name") or names.get(normalize(name), "")),
                         "price": price, "stock": stock, "unit": str(row.get("unit_type") or "")})
        _cached_rows, _cached_at = rows, time.monotonic()
        return rows

def is_english(question):
    return not bool(re.search(r"[\u1780-\u17ff]", question))

# Remove question scaffolding without guessing a product.
KM_PREFIX = ("សួស្តី", "សួស្ដី", "បង", "សូម", "តើ", "ខ្ញុំចង់ទិញ", "ខ្ញុំចង់រក", "ចង់ទិញ", "ចង់រក", "ស្វែងរក", "រកទិញ", "រក", "តម្លៃ", "តំលៃ", "ស្តុក", "មានលក់", "មាន")
KM_SUFFIX = ("នៅសល់ប៉ុន្មាន", "នៅស្តុកទេ", "មានក្នុងស្តុកទេ", "មានស្តុកទេ", "តម្លៃប៉ុន្មាន", "តំលៃប៉ុន្មាន", "ថ្លៃប៉ុន្មាន", "ប៉ុន្មានដុល្លារ", "ប៉ុន្មាន", "មានអត់", "មានទេ", "អត់", "ទេ", "ទៀត", "បង", "សូម")
EN_STOP = set("hi hello please tell me can you i want to buy do have any is there what the price cost how much many stock in available for sale find search product products show of a an".split())

def product_query(question):
    q = normalize(question).strip(" ?!.៖,។")
    if is_english(q):
        return " ".join(w for w in re.findall(r"[\w-]+", q) if w not in EN_STOP)
    for _ in range(6):
        previous = q
        for part in KM_PREFIX:
            if q.startswith(part) and not (part == "មាន" and q.startswith("មាន់")):
                q = q[len(part):].strip(" ?!.៖,។")
                break
        for part in KM_SUFFIX:
            if q.endswith(part):
                q = q[:-len(part)].strip(" ?!.៖,។")
                break
        if q == previous:
            break
    return q

def match_score(name, q):
    name = normalize(name)
    if not name or not q:
        return None
    if name == q: return 0
    if name.startswith(q): return 1
    if q in name: return 2
    flat, flat_q = name.replace(" ", ""), q.replace(" ", "")
    if flat.startswith(flat_q): return 3
    if flat_q in flat: return 4
    words = q.split()
    if len(words) > 1 and all(word in name for word in words): return 5
    return None

def search_products(question, rows, limit=5):
    q = product_query(question)
    if len(q.replace(" ", "")) < 2:
        return []
    found = []
    for item in rows:
        scores = [match_score(item.get(field), q) for field in ("name", "en")]
        scores = [s for s in scores if s is not None]
        if scores:
            found.append((min(scores), len(item["name"]), item["name"], item))
    return [entry[3] for entry in sorted(found, key=lambda x:x[:3])[:limit]]

def answer(question, base, rows=None):
    english = is_english(question)
    q = normalize(question)
    shop = {"text": "🛒 Shop" if english else "🛒 ទិញទំនិញ", "url": base + "/", "style": "success"}
    history = {"text": "🧾 My invoices" if english else "🧾 វិក្កយបត្ររបស់ខ្ញុំ", "url": base + "/history.html", "style": "primary"}
    contact = {"text": "☎️ Contact" if english else "☎️ ទំនាក់ទំនង", "url": base + "/contact.html"}
    guides = {"text": "📚 Farming lessons" if english else "📚 មេរៀនកសិកម្ម", "url": base + "/guides.html"}
    default = {"inline_keyboard": [[shop], [history, contact], [guides]]}
    if any(w in q for w in ("invoice", "receipt", "my order", "វិក្កយបត្រ", "ប្រវត្តិបញ្ជាទិញ", "ការបញ្ជាទិញរបស់ខ្ញុំ", "បោះពុម្ព")):
        return ("Please sign in on the store, open your order history, and tap Invoice to print your own invoice." if english else "សូមចូលគណនីហាង បើកប្រវត្តិបញ្ជាទិញ រួចចុច Invoice ដើម្បីបោះពុម្ពវិក្កយបត្ររបស់អ្នក។", default)
    if any(w in q for w in ("contact", "phone number", "ទំនាក់ទំនង", "លេខទូរស័ព្ទ")):
        return ("Customer support: 087 515 222." if english else "សូមទាក់ទងផ្នែកសេវាអតិថិជន៖ 087 515 222។", default)
    if any(w in q for w in ("how to", "how do", "dosage", "vaccine dose", "របៀប", "ព្យាបាល", "កម្រិតថ្នាំ", "ថ្នាំប៉ុន្មាន", "វ៉ាក់សាំងប៉ុន្មាន")):
        return ("Please consult our farming lessons or contact qualified agricultural or veterinary support for treatment and dosing advice." if english else "សូមមើលមេរៀនកសិកម្ម ឬទាក់ទងអ្នកជំនាញកសិកម្ម/ពេទ្យសត្វសម្រាប់ការព្យាបាល និងកម្រិតប្រើប្រាស់ថ្នាំ។", default)
    if len(question) > 200 or not product_query(question):
        matches = []
    else:
        matches = search_products(question, public_catalog() if rows is None else rows)
    if not matches:
        return ("Hello! Please type a product name, for example 'coffee seedling' or 'pH meter'. I can check catalog prices and stock. For other enquiries, contact us." if english else "សួស្តីបង! សូមវាយឈ្មោះទំនិញ ឧ. «កូនកាហ្វេ» ឬ «pH meter»។ ខ្ញុំអាចឆែកតម្លៃ និងស្តុកក្នុងហាងបាន។ បើមានសំណួរផ្សេង សូមទាក់ទងហាង។", default)
    heading = "🔎 <b>Matching products</b>" if english else "🔎 <b>ទំនិញដែលរកឃើញ</b>"
    lines, buttons = [heading], []
    for item in matches:
        name = (item["en"] or item["name"]) if english else item["name"]
        lines.append("\n<b>" + html.escape(name[:150]) + "</b>")
        km_units = {"plant": "ដើម", "animal": "ក្បាល", "item": "គ្រឿង", "pack": "កញ្ចប់", "bottle": "ដប", "pair": "គូ", "kg": "គីឡូក្រាម", "m": "ម៉ែត្រ"}
        en_units = {"ដើម": "plants", "ក្បាល": "heads", "គ្រឿង": "units", "កញ្ចប់": "packs", "ដប": "bottles", "ចាន": "plates", "កែវ": "cups", "គីឡូក្រាម": "kg", "ម៉ែត្រ": "m", "plant": "plants", "animal": "heads", "item": "units", "pack": "packs"}
        unit = html.escape((en_units if english else km_units).get(item["unit"], item["unit"])[:30])
        lines.append(("Price" if english else "តម្លៃ") + f": ${item['price']:.2f}  ·  " + ("Stock" if english else "ស្តុក") + f": {item['stock']} {unit}")
        if item["stock"] > 0 and item["price"] > 0:
            buttons.append([{"text": ("View · " if english else "មើល · ") + name[:45], "url": base + "/food-detail.html?id=" + quote(item["id"], safe="")}])
    lines.append("\n" + ("Stock and price may change; confirm at checkout. Thank you!" if english else "តម្លៃ និងស្តុកអាចប្រែប្រួល។ សូមផ្ទៀងនៅពេលបញ្ជាទិញ។ អរគុណបង!"))
    return "\n".join(lines), {"inline_keyboard": buttons + [[shop], [history, contact]]}

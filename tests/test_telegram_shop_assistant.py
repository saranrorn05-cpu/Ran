from utils import telegram_shop_assistant as bot

BASE = "https://kc-stor.up.railway.app"
ITEMS = [
    {"id":"chick", "name":"កូនមាន់ស្រុក", "en":"Local chicken chick", "price":1.0, "stock":50, "unit":"animal"},
    {"id":"coffee", "name":"កូនកាហ្វេ (Coffee)", "en":"Coffee seedling", "price":0.75, "stock":50, "unit":"plant"},
    {"id":"meter", "name":"ឧបករណ៍វាស់ pH ទឹកឌីជីថល", "en":"Digital water pH meter", "price":4.50, "stock":50, "unit":"គ្រឿង"},
]

def test_khmer_query_and_unit():
    text, keys = bot.answer("តើមានកូនមាន់ទេ", BASE, ITEMS)
    assert "$1.00" in text and "50 ក្បាល" in text
    assert keys["inline_keyboard"][0][0]["url"].endswith("id=chick")

def test_english_query_uses_catalog_price():
    text, keys = bot.answer("How much is coffee seedling?", BASE, ITEMS)
    assert "$0.75" in text and "50 plants" in text

def test_invoice_requires_customer_login():
    text, keys = bot.answer("វិក្កយបត្រ", BASE, ITEMS)
    assert "គណនី" in text and "history.html" in str(keys)

def test_unknown_question_and_safe_guidance():
    text, keys = bot.answer("unrelated product", BASE, ITEMS)
    assert "Please type a product name" in text
    text, keys = bot.answer("how to use fertilizer", BASE, ITEMS)
    assert "qualified" in text

def test_no_buy_button_for_out_of_stock():
    item = dict(ITEMS[0], stock=0)
    text, keys = bot.answer("កូនមាន់", BASE, [item])
    assert "0 ក្បាល" in text and "id=chick" not in str(keys)

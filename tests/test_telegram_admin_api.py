"""Isolated checks for private admin reports; no live database or Telegram messages."""
from datetime import datetime, timezone, timedelta
from types import SimpleNamespace
from unittest.mock import Mock

from api import telegram_admin_api as report


def test_intents_and_private_chat():
    assert report.request_kind("ថ្ងៃនេះលក់ទំនិញបានម៉ាន?") == "sales"
    assert report.request_kind("អីវ៉ាន់ណាខ្លះអស់ស្ដុត") == "stock"
    assert report.request_kind("ខាតម៉ាន") == "expiry"
    assert report.request_kind("វិភាគហាង") == "analysis"
    assert report.request_kind("កូនមាន់តម្លៃប៉ុន្មាន?") is None
    assert report.private_sender({"chat":{"type":"group","id":-1},"from":{"id":1}}) is None
    assert report.private_sender({"chat":{"type":"private","id":1},"from":{"id":2}}) is None
    assert report.private_sender({"chat":{"type":"private","id":1},"from":{"id":1}}) == "1"


def test_cambodian_day():
    day,_,_=report.business_day_bounds(datetime(2026,12,24,18,0,tzinfo=timezone.utc))
    assert day.isoformat()=="2026-12-25"


def test_unlinked_never_returns_sales(monkeypatch):
    monkeypatch.setattr(report,"authorized",lambda message:False)
    db=Mock(side_effect=AssertionError("unlinked report read database"))
    monkeypatch.setattr(report,"get_db",db)
    text,_=report.reply({}, "sales","https://example.com")
    assert "Admin" in text and "Order ថ្ងៃនេះ" not in text
    db.assert_not_called()


def test_admin_pair_and_replay_rejected(monkeypatch):
    token="a"*32
    row={"_id":"admin-1","token_hash":report.nonce_hash(token),"expires_epoch":int(report.time.time())+60,"session_version":"1","telegram_user_id":None}
    users=Mock();users.find_one.return_value={"role_name":"Admin","status":"Active","session_version":"1"}
    links=Mock();links.find_one.side_effect=lambda query:row if row.get("token_hash")==query.get("token_hash") else None
    def update(query,operation):
        row.update(operation["$set"]);return SimpleNamespace(modified_count=1)
    links.update_one.side_effect=update
    db=SimpleNamespace(users=users,telegram_sales_links=links)
    monkeypatch.setattr(report,"get_db",lambda:db)
    monkeypatch.setattr(report,"run_in_transaction",lambda f:f())
    msg={"chat":{"type":"private","id":42},"from":{"id":42}}
    assert report.consume_link(msg,token)
    assert row["telegram_user_id"]=="42"
    assert not report.consume_link(msg,token)
    assert report.valid_link(row,db)
    users.find_one.return_value={"role_name":"Customer","status":"Active","session_version":"1"}
    assert not report.valid_link(row,db)


def test_daily_sales_only_paid_and_not_cancelled(monkeypatch):
    db=Mock()
    db.orders.find.return_value=[
        {"_id":"1","status":"Completed","payment_status":"Paid","total":5.5},
        {"_id":"2","status":"Cancelled","payment_status":"Paid","total":100},
        {"_id":"3","status":"Pending","payment_status":"Pending","total":3}
    ]
    db.order_items.find.return_value=[{"qty":2}]
    text=report.daily_sales(db)
    assert "$5.50" in text and "$100.00" not in text
    assert "មិនទាន់បង់៖ <b>1</b>" in text
    assert db.order_items.find.call_args.args[0] == {"order_id":{"$in":["1"]}}


def test_inventory_and_expiry_unknown():
    db=Mock()
    db.foods.find.return_value=[{"name":"A","stock":0},{"name":"B","stock":2},{"name":"C","stock":80,"unit_type":"kg"}]
    text=report.inventory_report(db)
    assert "A — 0" in text and "C — 80 kg" in text
    db.telegram_inventory_lots.find.return_value=[]
    assert "មិនអាចគណនា" in report.expiry_report(db)


def test_expiry_loss_distinguished():
    db=Mock()
    today=datetime.now(report.CAMBODIA).date()
    db.telegram_inventory_lots.find.return_value=[{
        "food_id":"a","expiry_date":(today-timedelta(days=1)).isoformat(),
        "remaining_qty":3,"disposed_qty":2,"cost_per_unit":2
    }]
    db.foods.find_one.return_value={"name":"A","unit_type":"kg"}
    text=report.expiry_report(db)
    assert "$6.00" in text and "$4.00" in text

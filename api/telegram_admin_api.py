"""Admin-only Telegram sales/inventory analytics and one-time account linking."""
from __future__ import annotations

from datetime import datetime, date, time as day_time, timedelta, timezone
from decimal import Decimal, InvalidOperation
import hashlib
import html
import re
import secrets
import time
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from api.security import require_admin, normalize_role
from config import TELEGRAM_BOT_USERNAME
from database.database import get_db, run_in_transaction

router = APIRouter(prefix="/api/telegram", tags=["telegram-admin"])
CAMBODIA = timezone(timedelta(hours=7))
LINK_TTL = 300
HIGH_STOCK = 50
EXCLUDED = {"cancelled", "canceled", "delivery failed", "failed", "refunded", "rejected"}


def admin_user(row: dict | None) -> bool:
    return bool(row and normalize_role(row.get("role_name")) == "admin" and str(row.get("status") or "Active").lower() == "active")


def nonce_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def private_sender(message: dict) -> str | None:
    chat, sender = message.get("chat") or {}, message.get("from") or {}
    if chat.get("type") != "private" or sender.get("is_bot") or type(sender.get("id")) is not int:
        return None
    if sender["id"] <= 0 or sender["id"] != chat.get("id"):
        return None
    return str(sender["id"])


def valid_link(row, db):
    if not row or not row.get("telegram_user_id"):
        return False
    user = db.users.find_one({"_id": str(row["_id"])}, {"role_name":1, "status":1, "session_version":1})
    return admin_user(user) and str(user.get("session_version") or "") == str(row.get("session_version") or "")


def authorized(message: dict) -> bool:
    sender = private_sender(message)
    if not sender:
        return False
    db = get_db()
    return any(valid_link(row, db) for row in db.telegram_sales_links.find({"telegram_user_id":sender}))


@router.get("/admin-link")
def link_status(admin: dict = Depends(require_admin)):
    db = get_db()
    row = db.telegram_sales_links.find_one({"_id":str(admin["_id"])})
    return JSONResponse({"linked":valid_link(row,db)},headers={"Cache-Control":"no-store"})


@router.post("/admin-link")
def new_link(admin: dict = Depends(require_admin)):
    username = TELEGRAM_BOT_USERNAME.lstrip("@")
    if not re.fullmatch(r"[A-Za-z0-9_]{5,32}",username):
        raise HTTPException(503,"Telegram bot unavailable")
    token = secrets.token_urlsafe(24)
    def issue():
        get_db().telegram_sales_links.update_one({"_id":str(admin["_id"])},{"$set":{
            "token_hash":nonce_hash(token), "expires_epoch":int(time.time())+LINK_TTL,
            "telegram_user_id":None, "session_version":str(admin.get("session_version") or "")
        }},upsert=True)
    run_in_transaction(issue)
    return JSONResponse({"url":f"https://t.me/{username}?start=sales_{token}","expires_in":LINK_TTL},headers={"Cache-Control":"no-store"})


@router.delete("/admin-link")
def revoke_link(admin: dict = Depends(require_admin)):
    run_in_transaction(lambda: get_db().telegram_sales_links.delete_one({"_id":str(admin["_id"])}))
    return {"linked":False}


def consume_link(message: dict, token: str) -> bool:
    sender = private_sender(message)
    if not sender or not re.fullmatch(r"[A-Za-z0-9_-]{32}",token):
        return False
    hashed = nonce_hash(token)
    def consume():
        db=get_db()
        row=db.telegram_sales_links.find_one({"token_hash":hashed})
        if not row or int(row.get("expires_epoch") or 0) <= int(time.time()):
            return False
        user=db.users.find_one({"_id":str(row["_id"])},{"role_name":1,"status":1,"session_version":1})
        if not admin_user(user) or str(user.get("session_version") or "") != str(row.get("session_version") or ""):
            return False
        result=db.telegram_sales_links.update_one({"_id":str(row["_id"]),"token_hash":hashed},{"$set":{
            "telegram_user_id":sender, "token_hash":None, "expires_epoch":0
        }})
        return result.modified_count == 1
    return run_in_transaction(consume)


def request_kind(question: str) -> str | None:
    q=re.sub(r"[\s\u200b\u200c\u200d]+","",question.lower())
    if q.startswith("/analysis") or any(x in q for x in ("វិភាគហាង","វិភាគស្តុក","វិភាគស្ដុក","storeanalysis","businessanalysis")):
        return "analysis"
    if q.startswith("/expiry") or any(x in q for x in ("ហួសកំណត់","ផុតកំណត់","ហួសដេលេ","ហួសដឺឡេ","ខាតបង់","ខាតម៉ាន","ខាតប៉ុន្មាន","បោះចោល","បស់ចោល","expire","expiry","waste","loss")):
        return "expiry"
    if q.startswith("/stock") or any(x in q for x in ("អស់ស្តុក","អស់ស្ដុក","អស់ស្ដុត","អស់ស្តុត","ស្តុកច្រើន","ស្ដុកច្រើន","ស្ដុតច្រេីន","ស្តុតច្រើន","ស្តុកច្រេីន","ស្ដុកច្រេីន","ស្តុកតិច","ស្ដុកតិច","outofstock","lowstock","highstock","inventoryreport")):
        return "stock"
    if q.startswith("/sales") or any(x in q for x in ("ចំណូល","របាយការណ៍លក់","លក់បានម៉ាន","លក់បានប៉ុន្មាន","លក់ដាច់បាន","todaysales","salestoday","revenuetoday","dailysales")) or ("លក់" in q and any(x in q for x in ("ថ្ងៃនេះ","ថ្ងៃនឹង","ថ្ងៃហ្នឹង","ថ្ងៃនិង","បានម៉ាន","បានប៉ុន្មាន"))):
        return "sales"
    return None


def business_day_bounds(now=None):
    now=now or datetime.now(timezone.utc)
    day=now.astimezone(CAMBODIA).date()
    def stored(d):
        return datetime.combine(d,day_time.min,CAMBODIA).astimezone().replace(tzinfo=None).isoformat(sep=" ",timespec="seconds")
    return day,stored(day),stored(day+timedelta(days=1))


def decimal(value, default=None):
    try:
        x=Decimal(str(value))
        return x if x.is_finite() and x >= 0 else default
    except (InvalidOperation,ValueError,TypeError):
        return default


def qty(value):
    return int(decimal(value,Decimal(0)))


def money(value):
    return f"${value:,.2f}"


def daily_sales(db):
    day,start,end=business_day_bounds()
    orders=list(db.orders.find({"created_at":{"$gte":start,"$lt":end}},{"_id":1,"status":1,"payment_status":1,"total":1,"total_before_wallet":1}))
    active=[o for o in orders if str(o.get("status","")).lower() not in EXCLUDED and str(o.get("payment_status","")).lower() not in {"refunded","failed"}]
    paid=[o for o in active if str(o.get("payment_status","")).lower()=="paid"]
    ids=[str(o["_id"]) for o in paid]
    units=sum(qty(x.get("qty")) for x in db.order_items.find({"order_id":{"$in":ids}},{"qty":1})) if ids else 0
    value=sum((decimal(o.get("total_before_wallet"),decimal(o.get("total"),Decimal(0))) for o in paid),Decimal(0))
    return f"📊 <b>របាយការណ៍លក់ថ្ងៃនេះ</b>\n📅 {day.isoformat()} (ម៉ោងកម្ពុជា)\n\n📦 Order ថ្ងៃនេះ៖ <b>{len(active)}</b>\n✅ បានសម្គាល់បង់រួច៖ <b>{len(paid)}</b>\n⏳ មិនទាន់បង់៖ <b>{len(active)-len(paid)}</b>\n🛒 ចំនួនទំនិញក្នុង Order បង់រួច៖ <b>{units}</b>\n💰 តម្លៃ Order បង់រួច៖ <b>{money(value)}</b>\n\nទិន្នន័យពី Order ដែលបង្កើតថ្ងៃនេះ មិនមែនចំណូលសុទ្ធ ឬប្រាក់ចូលធនាគារទាំងអស់ទេ។"


def inventory_report(db):
    foods=list(db.foods.find({"status":"Active"},{"name":1,"stock":1,"unit_type":1}))
    out=[x for x in foods if qty(x.get("stock")) == 0]
    low=[x for x in foods if 0<qty(x.get("stock"))<=5]
    high=sorted([x for x in foods if qty(x.get("stock"))>=HIGH_STOCK],key=lambda x:qty(x.get("stock")),reverse=True)
    def listing(rows):
        if not rows:return "• គ្មាន"
        result=[]
        for x in rows[:8]:
            name=html.escape(str(x.get("name")or"")[:110])
            unit=html.escape(str(x.get("unit_type")or"")[:25])
            result.append(f"• {name} — {qty(x.get('stock'))} {unit}")
        if len(rows)>8:result.append(f"• និង {len(rows)-8} មុខទៀត")
        return "\n".join(result)
    return f"📦 <b>ស្ថានភាពស្តុកពិត</b>\nទំនិញកំពុងលក់៖ {len(foods)} មុខ\n\n🔴 អស់ស្តុក ({len(out)})\n{listing(out)}\n\n🟡 ស្តុកតិច 1–5 ({len(low)})\n{listing(low)}\n\n🟢 ស្តុកច្រើន ≥{HIGH_STOCK} ({len(high)})\n{listing(high)}\n\nកម្រិតទាំងនេះសម្រាប់តាមដានបឋម មិនមែនសញ្ញាត្រូវបោះចោលទេ។"


class LotInput(BaseModel):
    food_id: str = Field(min_length=1,max_length=96)
    lot_code: str = Field(min_length=1,max_length=48)
    expiry_date: date
    remaining_qty: int = Field(ge=0,le=10000000)
    disposed_qty: int = Field(ge=0,le=10000000)
    cost_per_unit: Decimal | None = Field(default=None,ge=0,le=1000000)


@router.get("/inventory-lots")
def list_lots(admin: dict = Depends(require_admin)):
    db=get_db()
    foods=[{"id":str(f["_id"]),"name":str(f.get("name") or ""),"unit":str(f.get("unit_type") or ""),"stock":qty(f.get("stock"))} for f in db.foods.find({"status":"Active"},{"name":1,"unit_type":1,"stock":1})]
    lots=[{k:l.get(k) for k in ("food_id","lot_code","expiry_date","remaining_qty","disposed_qty","cost_per_unit")} for l in db.telegram_inventory_lots.find({})]
    return JSONResponse({"foods":foods,"lots":lots},headers={"Cache-Control":"no-store"})


@router.post("/inventory-lots")
def save_lot(data: LotInput, admin: dict = Depends(require_admin)):
    lot=data.lot_code.strip()
    if not lot or not data.food_id.strip():
        raise HTTPException(400,"Product and lot code are required")
    def save():
        db=get_db()
        food=db.foods.find_one({"_id":data.food_id},{"stock":1,"status":1})
        if not food or food.get("status")!="Active":
            raise HTTPException(404,"Product unavailable")
        lot_id=nonce_hash(data.food_id+"|"+lot)
        other=sum(qty(x.get("remaining_qty")) for x in db.telegram_inventory_lots.find({"food_id":data.food_id}) if str(x["_id"])!=lot_id)
        if other+data.remaining_qty>qty(food.get("stock")):
            raise HTTPException(400,"Recorded remaining lots cannot exceed actual product stock")
        db.telegram_inventory_lots.update_one({"_id":lot_id},{"$set":{
            "food_id":data.food_id,"lot_code":lot,"expiry_date":data.expiry_date.isoformat(),
            "remaining_qty":data.remaining_qty,"disposed_qty":data.disposed_qty,
            "cost_per_unit":float(data.cost_per_unit) if data.cost_per_unit is not None else None,
            "updated_epoch":int(time.time())
        }},upsert=True)
    run_in_transaction(save)
    return {"success":True}


def expiry_report(db):
    today=datetime.now(CAMBODIA).date()
    rows=list(db.telegram_inventory_lots.find({}))
    if not rows:
        return "⏳ <b>ផុតកំណត់ និងការខាតបង់</b>\nមិនទាន់មានកំណត់ត្រា Lot ថ្ងៃផុតកំណត់ និងថ្លៃដើម។ មិនអាចគណនាថាហួសកំណត់ ឬខាតប៉ុន្មានបានទេ។ សូមបញ្ចូលក្នុង Admin → Reports។"
    expired,soon=[],[]
    risk=Decimal(0);loss=Decimal(0);missing_risk=missing_loss=0
    names={}
    for row in rows:
        try: expiration=date.fromisoformat(str(row.get("expiry_date")))
        except (ValueError,TypeError):continue
        remaining=qty(row.get("remaining_qty"));disposed=qty(row.get("disposed_qty"));cost=decimal(row.get("cost_per_unit"))
        if expiration<today and remaining:
            expired.append((row,expiration,remaining))
            if cost is None:missing_risk+=1
            else:risk+=remaining*cost
        elif today<=expiration<=today+timedelta(days=7) and remaining:soon.append((row,expiration,remaining))
        if disposed:
            if cost is None:missing_loss+=1
            else:loss+=disposed*cost
    def lines(items):
        if not items:return "• គ្មានក្នុងកំណត់ត្រា"
        out=[]
        for row,exp,remaining in items[:8]:
            id=str(row.get("food_id"))
            if id not in names:
                food=db.foods.find_one({"_id":id},{"name":1,"unit_type":1}) or {}
                names[id]=(html.escape(str(food.get("name")or"ទំនិញ")[:100]),html.escape(str(food.get("unit_type")or"")[:22]))
            name,unit=names[id]
            out.append(f"• {name} — {remaining} {unit} · {exp.isoformat()}")
        if len(items)>8:out.append(f"• និង {len(items)-8} Lot ទៀត")
        return "\n".join(out)
    return f"⏳ <b>ផុតកំណត់ និងការខាតបង់</b>\nកំណត់ត្រា Lot: {len(rows)} (តែ Lot ដែល Admin បញ្ចូល)\n🔴 ហួសកំណត់ ({len(expired)})\n{lines(expired)}\n\n🟡 ផុតកំណត់ក្នុង 7 ថ្ងៃ ({len(soon)})\n{lines(soon)}\n\n💵 ថ្លៃដើមស្តុកហួសកំណត់ដែលបានកត់ត្រា៖ {money(risk)} ({missing_risk} Lot ខ្វះថ្លៃដើម)\n📉 ថ្លៃដើមបោះចោលដែលបានកត់ត្រា៖ {money(loss)} ({missing_loss} Lot ខ្វះថ្លៃដើម)\n\nនេះជាកំណត់ត្រាដោយ Admin មិនច្រាសតម្លៃ/ស្តុកស្វ័យប្រវត្តិទេ។ ផ្ទៀងផ្ទាត់ស្តុកជាក់ស្តែងមុនសម្រេចបោះចោល។"


def reply(message: dict, kind: str, base: str):
    report_button={"text":"🔐 Admin Reports / ភ្ជាប់ Admin","url":base+"/dashboard/reports","style":"primary"}
    keys={"inline_keyboard":[[report_button]]}
    if not authorized(message):
        return "🔐 របាយការណ៍លក់ ស្តុក និងការខាតបង់ សម្រាប់ Admin តែប៉ុណ្ណោះ។ សូមចូលគណនី Admin លើគេហទំព័រ → Reports → ភ្ជាប់ Telegram។",keys
    db=get_db()
    funcs={"sales":daily_sales,"stock":inventory_report,"expiry":expiry_report}
    if kind=="analysis":
        text="\n\n".join(fn(db) for fn in funcs.values())
    else:text=funcs[kind](db)
    # Telegram limits messages to 4096 characters. Individual reports are bounded;
    # the combined summary sends a navigation menu instead if it is lengthy.
    if len(text)>3800:
        text=daily_sales(db)+"\n\n📦 ប្រើ /stock សម្រាប់ស្តុក និង /expiry សម្រាប់ផុតកំណត់។"
    keys={"inline_keyboard":[[{"text":"📊 លក់ថ្ងៃនេះ","callback_data":"admin_sales","style":"primary"},{"text":"📦 ស្តុក","callback_data":"admin_stock"}],[{"text":"⏳ ផុតកំណត់/ខាតបង់","callback_data":"admin_expiry"}],[report_button]]}
    return text,keys

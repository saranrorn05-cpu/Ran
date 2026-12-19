from __future__ import annotations

from pathlib import Path
from typing import Annotated, Literal

from pymongo.errors import DuplicateKeyError
import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse

from pydantic import BaseModel, ConfigDict, Field

from api.security import require_admin
from database.database import get_db, now_iso, run_in_transaction, serialize_doc
from controllers.dashboard_controller import dashboard_page
from controllers.demo_sales_controller import build_demo_sales


router = APIRouter(tags=["admin-pages"])


@router.get("/dashboard/guides", response_class=HTMLResponse)
def dashboard_guide_videos():
    return dashboard_page("guide-videos.html")


@router.get("/dashboard", response_class=HTMLResponse)
def dashboard_overview():
    return dashboard_page("index.html")


@router.get("/farm/dashboard", response_class=HTMLResponse)
@router.get("/farm", response_class=HTMLResponse)
def farm_dashboard():
    return dashboard_page("restaurant-dashboard-unified.html")


@router.get("/staff/dashboard", response_class=HTMLResponse)
@router.get("/staff", response_class=HTMLResponse)
def staff_dashboard():
    return dashboard_page("staff-dashboard.html")


@router.get("/restaurant/dashboard", response_class=HTMLResponse)
def restaurant_dashboard():
    return dashboard_page("restaurant-dashboard-unified.html")



@router.get("/restaurant/menu", response_class=HTMLResponse)
def restaurant_menu():
    return dashboard_page("foods.html")


@router.get("/restaurant/menu/insert", response_class=HTMLResponse)
def restaurant_menu_insert():
    return dashboard_page("product-insert.html")


@router.get("/restaurant/menu/update", response_class=HTMLResponse)
def restaurant_menu_update():
    return dashboard_page("product-update.html")


@router.get("/restaurant/menu/delete")
def restaurant_menu_delete():
    return RedirectResponse(url="/restaurant/menu", status_code=303)


@router.get("/restaurant/menu/categories", response_class=HTMLResponse)
def restaurant_menu_categories():
    return dashboard_page("product-categories.html")


@router.get("/restaurant/orders", response_class=HTMLResponse)
def restaurant_orders():
    return dashboard_page("orders.html")


@router.get("/restaurant/reviews", response_class=HTMLResponse)
def restaurant_reviews():
    return dashboard_page("reviews_unified.html")


@router.get("/restaurant/reviews/food", response_class=HTMLResponse)
def restaurant_reviews_food():
    return dashboard_page("reviews_unified.html")


@router.get("/restaurant/reviews/restaurant", response_class=HTMLResponse)
def restaurant_reviews_restaurant():
    return dashboard_page("reviews_unified.html")


@router.get("/restaurant/reviews/delivery", response_class=HTMLResponse)
def restaurant_reviews_delivery():
    return dashboard_page("reviews_unified.html")


@router.get("/restaurant/reviews/feedback", response_class=HTMLResponse)
def restaurant_reviews_feedback():
    return dashboard_page("reviews_unified.html")


@router.get("/restaurant/reviews/complaints", response_class=HTMLResponse)
def restaurant_reviews_complaints():
    return dashboard_page("reviews_unified.html")


@router.get("/restaurant/reports", response_class=HTMLResponse)
def restaurant_reports():
    return dashboard_page("reports.html")


@router.get("/restaurant/food-analysis", response_class=HTMLResponse)
def restaurant_food_analysis():
    return dashboard_page("food-analysis.html")


@router.get("/restaurant/foods")
def restaurant_foods_alias():
    return RedirectResponse(url="/restaurant/menu", status_code=303)


@router.get("/restaurant/foods/insert")
def restaurant_foods_insert_alias():
    return RedirectResponse(url="/restaurant/menu/insert", status_code=303)


@router.get("/restaurant/foods/update")
def restaurant_foods_update_alias():
    return RedirectResponse(url="/restaurant/menu/update", status_code=303)


@router.get("/restaurant/foods/categories")
def restaurant_foods_categories_alias():
    return RedirectResponse(url="/restaurant/menu/categories", status_code=303)


@router.get("/delivery")
@router.get("/delivery/")
def delivery_root():
    return RedirectResponse(url="/delivery/orders", status_code=303)


@router.get("/delivery/dashboard")
def delivery_dashboard():
    return RedirectResponse(url="/delivery/orders", status_code=303)


@router.get("/delivery/orders", response_class=HTMLResponse)
def delivery_orders():
    return dashboard_page("delivery-page.html")


@router.get("/delivery/pickup-location", response_class=HTMLResponse)
def delivery_pickup_location():
    return dashboard_page("delivery-page.html")


@router.get("/delivery/customer-location", response_class=HTMLResponse)
def delivery_customer_location():
    return dashboard_page("delivery-page.html")


@router.get("/delivery/status", response_class=HTMLResponse)
def delivery_status():
    return dashboard_page("delivery-page.html")


@router.get("/delivery/completed", response_class=HTMLResponse)
def delivery_completed():
    return dashboard_page("delivery-page.html")


@router.get("/delivery/earnings", response_class=HTMLResponse)
def delivery_earnings():
    return dashboard_page("delivery-page.html")


@router.get("/delivery/history", response_class=HTMLResponse)
def delivery_history():
    return dashboard_page("delivery-page.html")


@router.get("/dashboard/pos", response_class=HTMLResponse)
def dashboard_pos():
    return dashboard_page("pos.html")


@router.get("/dashboard/orders", response_class=HTMLResponse)
def dashboard_orders():
    return dashboard_page("orders.html")

@router.get("/dashboard/buyer-history", response_class=HTMLResponse)
def dashboard_buyer_history():
    return dashboard_page("buyer-history.html")

@router.get("/dashboard/pending-orders", response_class=HTMLResponse)
def dashboard_pending_orders():
    return dashboard_page("pending-orders.html")

@router.get("/restaurant/buyer-history", response_class=HTMLResponse)
def restaurant_buyer_history():
    return dashboard_page("buyer-history.html")

@router.get("/restaurant/pending-orders", response_class=HTMLResponse)
def restaurant_pending_orders():
    return dashboard_page("pending-orders.html")

@router.get("/dashboard/cashouts", response_class=HTMLResponse)
def dashboard_cashouts():
    return dashboard_page("cashouts.html")


@router.get("/dashboard/delivery-failures", response_class=HTMLResponse)
def dashboard_delivery_failures():
    return dashboard_page("delivery-failures.html")


@router.get("/dashboard/foods", response_class=HTMLResponse)
def dashboard_foods():
    return dashboard_page("foods.html")


@router.get("/dashboard/foods/catalog-drafts", response_class=HTMLResponse)
def dashboard_catalog_drafts():
    return dashboard_page("catalog-drafts.html")


_DRAFT_SETTINGS_PREFIX = "agriculture-draft:"
_DRAFT_PRODUCT_PREFIX = "AG-"
_DRAFT_EDITABLE = ("name", "price_usd", "stock_on_hand")


class DraftEdit(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=200)
    price_usd: float | None = Field(ge=0, le=1000000, allow_inf_nan=False)
    stock_on_hand: int | None = Field(ge=0, le=1000000, strict=True)


class DraftPublish(DraftEdit):
    price_usd: float = Field(gt=0, le=1000000, allow_inf_nan=False)
    stock_on_hand: int = Field(gt=0, le=1000000, strict=True)
    category_id: str = Field(min_length=1, max_length=95)
    unit_type: Literal["item", "animal", "plant", "pack", "bag", "kg", "set", "bottle", "meter"]
    confirm_publish: Literal[True]


def _catalog_groups():
    folder = Path(__file__).resolve().parents[1] / "database" / "catalog_drafts"
    groups = {
        "seeds": "គ្រាប់ពូជដំណាំ",
        "plants": "កសិកម្ម៖ កូនឈើ និងផ្កា",
        "animals": "ពូជសត្វចិញ្ចឹម",
        "fertilizers": "ជី និងសម្ភារៈកែលម្អដី",
        "supplies": "ឧបករណ៍កសិកម្ម ស្រោចទឹក និងថែទាំសត្វ",
    }
    rows = []
    for group_id, label in groups.items():
        records = json.loads((folder / f"{group_id}.json").read_text(encoding="utf-8"))
        rows.append({"id": group_id, "label": label, "items": records})
    return rows


@router.get("/api/admin/catalog-drafts", dependencies=[Depends(require_admin)])
def admin_catalog_drafts():
    groups = _catalog_groups()
    keys = [_DRAFT_SETTINGS_PREFIX + row["sku"] for g in groups for row in g["items"]]
    db = get_db()
    saved = {doc["_id"]: doc for doc in db.settings.find({"_id": {"$in": keys}})}
    live_ids = {_DRAFT_PRODUCT_PREFIX + row["sku"] for group in groups for row in group["items"]}
    published = {doc["_id"] for doc in db.foods.find({"_id": {"$in": list(live_ids)}}, {"_id": 1})}
    index = 0
    for group in groups:
        for row in group["items"]:
            edits = saved.get(_DRAFT_SETTINGS_PREFIX + row["sku"], {})
            row.update({key: edits[key] for key in _DRAFT_EDITABLE if key in edits})
            row.update(seller="K&C Store", sample_stock=1 + index % 20)
            index += 1
        group["items"] = [row for row in group["items"] if _DRAFT_PRODUCT_PREFIX + row["sku"] not in published]
    return JSONResponse({"groups": groups}, headers={"Cache-Control": "private, no-store"})


@router.put("/api/admin/catalog-drafts/{sku}", dependencies=[Depends(require_admin)])
def update_catalog_draft(sku: str, payload: DraftEdit):
    if not any(row["sku"] == sku for g in _catalog_groups() for row in g["items"]):
        raise HTTPException(status_code=404, detail="Catalog draft not found")
    updates = payload.model_dump()
    if payload.price_usd is not None:
        if round(payload.price_usd, 2) != payload.price_usd:
            raise HTTPException(status_code=422, detail="Price supports up to two decimal places")
    settings = get_db().settings
    query = {"_id": _DRAFT_SETTINGS_PREFIX + sku}
    settings.update_one(query, {"$set": updates}, upsert=True)
    saved = settings.find_one(query)
    return JSONResponse(
        {"item": {key: saved[key] for key in _DRAFT_EDITABLE}},
        headers={"Cache-Control": "private, no-store"},
    )


@router.post("/api/admin/catalog-drafts/{sku}/publish", dependencies=[Depends(require_admin)])
def publish_catalog_draft(sku: str, payload: DraftPublish):
    draft = next((row for group in _catalog_groups() for row in group["items"] if row["sku"] == sku), None)
    if not draft:
        raise HTTPException(status_code=404, detail="Catalog draft not found")
    if round(payload.price_usd, 2) != payload.price_usd:
        raise HTTPException(status_code=422, detail="Price supports up to two decimal places")
    db = get_db()
    catalog_id = _DRAFT_PRODUCT_PREFIX + sku
    if db.foods.find_one({"_id": catalog_id}) or db.foods.find_one({"name": payload.name}):
        raise HTTPException(status_code=409, detail="A matching product already exists. Edit that product instead.")
    if not db.categories.find_one({"_id": payload.category_id, "status": {"$ne": "Inactive"}}):
        raise HTTPException(status_code=422, detail="Choose an existing active category")
    doc = {
        "_id": catalog_id, "name": payload.name, "category_id": payload.category_id,
        "price": payload.price_usd, "stock": payload.stock_on_hand, "unit_type": payload.unit_type,
        "status": "Active", "image": "", "variations": [], "addons": [],
        "description": "", "rating": 0, "review_count": 0, "created_at": now_iso(),
    }
    try:
        db.foods.insert_one(doc)
    except DuplicateKeyError as exc:
        raise HTTPException(status_code=409, detail="Product already published") from exc
    return JSONResponse({"food": serialize_doc(doc)}, headers={"Cache-Control": "private, no-store"})


_Count = Annotated[int, Field(ge=0, le=1000000, strict=True)]


class DraftStockBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")
    final_stock: _Count
    prior_stock: dict[str, _Count | None] = Field(min_length=1, max_length=343)
    confirm_stock: Literal[True]


@router.post("/api/admin/catalog-drafts/stock-batch", dependencies=[Depends(require_admin)])
def draft_stock_batch(payload: DraftStockBatch):
    known = {row["sku"] for group in _catalog_groups() for row in group["items"]}
    if not payload.prior_stock.keys() <= known:
        raise HTTPException(status_code=422, detail="Unknown draft")
    db = get_db()
    changes = {sku: previous for sku, previous in payload.prior_stock.items() if previous != payload.final_stock}

    def write_batch():
        if any(db.foods.find_one({"_id": _DRAFT_PRODUCT_PREFIX + sku}) for sku in payload.prior_stock):
            raise HTTPException(status_code=409, detail="A draft was published since the preview")
        keys = [_DRAFT_SETTINGS_PREFIX + sku for sku in payload.prior_stock]
        before = {row["_id"]: row.get("stock_on_hand") for row in db.settings.find({"_id": {"$in": keys}})}
        if any(before.get(_DRAFT_SETTINGS_PREFIX + sku) != previous for sku, previous in payload.prior_stock.items()):
            raise HTTPException(status_code=409, detail="Draft stock changed since the preview")
        for sku in changes:
            db.settings.update_one({"_id": _DRAFT_SETTINGS_PREFIX + sku},
                                   {"$set": {"stock_on_hand": payload.final_stock}}, upsert=True)
        after = {row["_id"]: row.get("stock_on_hand") for row in db.settings.find({"_id": {"$in": keys}})}
        if any(after.get(key) != payload.final_stock for key in keys):
            raise HTTPException(status_code=500, detail="Could not verify saved draft stock")

    run_in_transaction(write_batch)
    return JSONResponse({"drafts_verified": len(payload.prior_stock), "changed": len(changes),
                         "stock_on_hand": payload.final_stock},
                        headers={"Cache-Control": "private, no-store"})


@router.get("/dashboard/foods/insert", response_class=HTMLResponse)
def dashboard_food_insert():
    return dashboard_page("product-insert.html")


@router.get("/dashboard/foods/update", response_class=HTMLResponse)
def dashboard_food_update():
    return dashboard_page("product-update.html")


@router.get("/dashboard/foods/delete")
def dashboard_food_delete():
    return RedirectResponse(url="/dashboard/foods", status_code=303)


@router.get("/dashboard/foods/categories", response_class=HTMLResponse)
def dashboard_food_categories():
    return dashboard_page("product-categories.html")


@router.get("/dashboard/coupons", response_class=HTMLResponse)
def dashboard_coupons():
    return dashboard_page("coupons.html")


@router.get("/dashboard/coupons/create", response_class=HTMLResponse)
def dashboard_coupon_create():
    return dashboard_page("coupon-create.html")


@router.get("/dashboard/coupons/update", response_class=HTMLResponse)
def dashboard_coupon_update():
    return dashboard_page("coupon-update.html")


@router.get("/dashboard/banners", response_class=HTMLResponse)
def dashboard_banners():
    return dashboard_page("banners.html")


@router.get("/dashboard/settings", response_class=HTMLResponse)
def dashboard_settings():
    return dashboard_page("settings.html")


@router.get("/restaurant/coupons", response_class=HTMLResponse)
def restaurant_coupons():
    return dashboard_page("coupons.html")


@router.get("/dashboard/reviews", response_class=HTMLResponse)
def dashboard_reviews_main():
    return dashboard_page("reviews_unified.html")

@router.get("/dashboard/reviews/food", response_class=HTMLResponse)
def dashboard_reviews_food():
    return dashboard_page("reviews_unified.html")

@router.get("/dashboard/reviews/restaurant", response_class=HTMLResponse)
def dashboard_reviews_restaurant():
    return dashboard_page("reviews_unified.html")

@router.get("/dashboard/reviews/delivery", response_class=HTMLResponse)
def dashboard_reviews_delivery():
    return dashboard_page("reviews_unified.html")

@router.get("/dashboard/reviews/feedback", response_class=HTMLResponse)
def dashboard_reviews_feedback():
    return dashboard_page("reviews_unified.html")

@router.get("/dashboard/reviews/complaints", response_class=HTMLResponse)
def dashboard_reviews_complaints():
    return dashboard_page("reviews_unified.html")


@router.get("/dashboard/notifications", response_class=HTMLResponse)
def dashboard_notifications():
    return dashboard_page("notifications.html")


@router.get("/dashboard/expenses", response_class=HTMLResponse)
def dashboard_expenses():
    return dashboard_page("expenses.html")


@router.get("/dashboard/objectives", response_class=HTMLResponse)
def dashboard_objectives():
    return dashboard_page("objectives.html")


@router.get("/dashboard/reports/demo-sales", response_class=HTMLResponse)
def dashboard_demo_sales():
    # Public shell contains no data; the bearer-authenticated API below supplies the report.
    return dashboard_page("demo-sales.html")


@router.get("/api/reports/demo-sales", dependencies=[Depends(require_admin)])
def demo_sales_api():
    return JSONResponse(build_demo_sales(), headers={"Cache-Control": "no-store"})


@router.get("/dashboard/reports", response_class=HTMLResponse)
def dashboard_reports():
    return dashboard_page("reports.html")


@router.get("/dashboard/finance-tracking", response_class=HTMLResponse)
def dashboard_finance_tracking():
    return dashboard_page("finance-tracking.html")


@router.get("/restaurant/finance-tracking", response_class=HTMLResponse)
def restaurant_finance_tracking():
    return dashboard_page("finance-tracking.html")


@router.get("/dashboard/food-analysis", response_class=HTMLResponse)
def dashboard_food_analysis():
    return dashboard_page("food-analysis.html")


@router.get("/dashboard/staff/login-history", response_class=HTMLResponse)
def dashboard_staff_login_history():
    return dashboard_page("staff-activity.html")


@router.get("/dashboard/staff/activity-history", response_class=HTMLResponse)
def dashboard_staff_activity_history():
    return dashboard_page("staff-activity.html")


@router.get("/dashboard/staff/working-hours", response_class=HTMLResponse)
def dashboard_staff_working_hours():
    return dashboard_page("staff-activity.html")


@router.get("/dashboard/staff/status", response_class=HTMLResponse)
def dashboard_staff_status():
    return dashboard_page("staff-activity.html")


@router.get("/dashboard/users/{role}", response_class=HTMLResponse)
def dashboard_users(role: str):
    return dashboard_page("users.html")


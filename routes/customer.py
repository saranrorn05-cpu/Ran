from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse

from controllers.customer_controller import customer_page
from controllers.catalog_preview import render_catalog_preview, preview_grid_products
from database.database import get_db


router = APIRouter(tags=["customer-pages"])


@router.get("/", response_class=HTMLResponse)
def index():
    return customer_page("index.html")


@router.get("/catalog-preview", response_class=HTMLResponse)
def catalog_preview():
    active = list(get_db().foods.find({"status": "Active"}, {"_id": 1, "status": 1, "name": 1, "price": 1, "image": 1}).sort("created_at", -1))
    return HTMLResponse(render_catalog_preview(active, include_reference_photos=True), headers={"Cache-Control": "public, max-age=60"})


@router.get("/api/public/catalog-grid")
def catalog_grid():
    active_ids = {str(row["_id"]) for row in get_db().foods.find({"status": "Active"}, {"_id": 1})}
    return JSONResponse({"products": preview_grid_products(active_ids)}, headers={"Cache-Control": "public, max-age=60"})


@router.get("/login", response_class=HTMLResponse)
def login():
    return customer_page("login.html")


@router.get("/food-detail.html", response_class=HTMLResponse)
def food_detail():
    return customer_page("food-detail.html")


@router.get("/history.html", response_class=HTMLResponse)
def history():
    return customer_page("history.html")


@router.get("/checkout.html", response_class=HTMLResponse)
def checkout():
    return customer_page("checkout.html")


@router.get("/free-delivery.html", response_class=HTMLResponse)
def free_delivery():
    return customer_page("free-delivery.html")


@router.get("/telegram-payment.html", response_class=HTMLResponse)
def telegram_payment():
    return customer_page("telegram-payment.html")


@router.get("/payment-success.html", response_class=HTMLResponse)
def payment_success():
    return customer_page("payment-success.html")


@router.get("/my-account.html", response_class=HTMLResponse)
def my_account():
    return customer_page("my-account.html")


@router.get("/customer/dashboard", response_class=HTMLResponse)
def role_customer_dashboard():
    return RedirectResponse(url="/", status_code=302)


@router.get("/dashboard.html", response_class=HTMLResponse)
def customer_dashboard():
    # Keep old customer dashboard links usable without showing its obsolete shell.
    return RedirectResponse(url="/", status_code=302)


@router.get("/contact.html", response_class=HTMLResponse)
def contact():
    return customer_page("contact.html")


@router.get("/review.html", response_class=HTMLResponse)
def review_page():
    return customer_page("review.html")


@router.get("/guides", response_class=HTMLResponse)
@router.get("/guides.html", response_class=HTMLResponse)
def guides_page():
    return customer_page("guides.html")


@router.get("/cart", response_class=HTMLResponse)
def cart_page():
    return RedirectResponse(url="/checkout.html", status_code=302)


@router.get("/images/{image_name:path}")
def get_image(image_name: str):
    from config import STATIC_DIR
    target = STATIC_DIR / "images" / image_name
    if target.exists():
        return FileResponse(str(target))
    return HTMLResponse(status_code=404)


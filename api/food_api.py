from __future__ import annotations

import shutil
import uuid
import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile
from api.security import require_management
from pymongo import ASCENDING, DESCENDING

from config import UPLOADS_DIR
from database.database import generate_object_id, get_db, now_iso, serialize_doc, serialize_docs
from models.category import CategoryBase, CategoryUpdate
from models.food import FoodUpdate


categories_router = APIRouter(prefix="/api/categories", tags=["categories"])
foods_router = APIRouter(prefix="/api/foods", tags=["foods"])

DEFAULT_VARIATIONS = [
    {"name": "កម្រិតស្ករ", "choices": ["0%", "25%", "50%", "100%"], "default": "50%"},
    {"name": "កម្រិតទឹកកក", "choices": ["0%", "50%", "100%"], "default": "100%"},
]

DEFAULT_ADDONS = [
    {"name": "ថែមគុជ", "price": 0.50},
    {"name": "ថែមឈីស", "price": 0.75},
    {"name": "ថែមស៊ុត", "price": 0.50},
]


def _id_query(item_id: str) -> dict[str, Any]:
    queries: list[dict[str, Any]] = [{"_id": item_id}]
    if ObjectId.is_valid(item_id):
        queries.append({"_id": ObjectId(item_id)})
    return {"$or": queries}


def _optional_float(value: Any) -> float | None:
    if value in (None, ""):
        return None
    return float(value)


def _float(value: Any, default: float = 0) -> float:
    if value in (None, ""):
        return default
    return float(value)


def _int(value: Any, default: int = 0) -> int:
    if value in (None, ""):
        return default
    return int(value)


def _parse_json_list(value: Any, fallback: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if value in (None, ""):
        return [dict(item) for item in fallback]
    parsed = value
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="Invalid variations/add-ons JSON") from exc
    if not isinstance(parsed, list):
        raise HTTPException(status_code=400, detail="Variations/add-ons must be a list")
    return [item for item in parsed if isinstance(item, dict)]


# This batch was explicitly sold as individual tools. The old insert form
# did not send a unit; it populated kg and food defaults on these exact rows.
_KC_INDIVIDUAL_EQUIPMENT_IDS = frozenset({
    "66de5842958d41f6b106a89f1ad49611",
    "0b41fabc77754729aa42cc8fe37f2016",
    "a2057380dca4471faf6cd5815c34c51d",
    "4fbbd9cdcce74f41b5fea1ed56621f09",
    "99edf982bf9f4172bc7217d2455420d4",
    "52a278e8b78546c79fef08233c8c7c4e",
    "4bb05ae865ef4f79960affeeb56d6fbd",
    "ecae09d212234e93b121e51889969008",
    "a2924264ec0c4d1a92566679c1183c34",
    "d94808ea1e3f4412a3b1d7c46185df45",
    "edc2cda2b043494cbdf0fea6c40abbca",
    "6f925bb830a7474bb7a21d72b3e72b9b",
    "a2a6cb7ffb3242d8b407e0aaf2d9f19c",
    "b5eb0e8f57f540f7b197f5e5964fca9e",
    "04a2a3a355294ababfc085a3f7eea825",
    "96ddc5947c0c4485802a7d94ef5d06d1",
})
_EQUIPMENT_CATEGORIES = {"cat_supplies", "5dd4673bc37b442e896650830963f88c"}


def _is_equipment(category_id: Any) -> bool:
    return str(category_id or "") in _EQUIPMENT_CATEGORIES


def _food_with_default_options(row: dict[str, Any]) -> dict[str, Any]:
    equipment = _is_equipment(row.get("category_id"))
    if equipment and str(row.get("_id")) in _KC_INDIVIDUAL_EQUIPMENT_IDS:
        if row.get("unit_type") in (None, "", "kg"):
            row["unit_type"] = "គ្រឿង"
        if row.get("variations") == DEFAULT_VARIATIONS:
            row["variations"] = []
        if row.get("addons") == DEFAULT_ADDONS:
            row["addons"] = []
        if row.get("review_count") == 0 and row.get("rating") == 5.0:
            row["rating"] = 0.0
    row.setdefault("variations", [] if equipment else [dict(item) for item in DEFAULT_VARIATIONS])
    row.setdefault("addons", [] if equipment else [dict(item) for item in DEFAULT_ADDONS])
    return row


async def _save_upload(image_file: UploadFile | None) -> str | None:
    if not image_file or not image_file.filename:
        return None

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    file_extension = image_file.filename.split(".")[-1] if "." in image_file.filename else "jpg"
    unique_filename = f"{uuid.uuid4()}.{file_extension}"
    file_path = UPLOADS_DIR / unique_filename
    with file_path.open("wb") as buffer:
        shutil.copyfileobj(image_file.file, buffer)
    return f"/uploads/{unique_filename}"


async def _read_food_payload(request: Request) -> tuple[dict[str, Any], UploadFile | None]:
    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        return await request.json(), None

    form = await request.form()
    data = dict(form)
    image_file = data.pop("image_file", None)
    if not isinstance(image_file, UploadFile) and not hasattr(image_file, "filename"):
        image_file = None
    return data, image_file


@categories_router.get("")
def list_categories(include_inactive: bool = False) -> dict[str, Any]:
    db = get_db()
    query: dict[str, Any] = {}
    if not include_inactive:
        query["status"] = {"$ne": "Inactive"}
    rows = list(db.categories.find(query).sort("created_at", ASCENDING))
    return {"success": True, "categories": serialize_docs(rows)}


@categories_router.post("", dependencies=[Depends(require_management)])
def create_category(payload: CategoryBase) -> dict[str, Any]:
    db = get_db()
    doc = {
        "_id": generate_object_id(),
        "name": payload.name,
        "description": payload.description,
        "status": "Active",
        "created_at": now_iso(),
    }
    db.categories.insert_one(doc)
    return {"success": True, "category": serialize_doc(doc)}


@categories_router.put("/{category_id}", dependencies=[Depends(require_management)])
def update_category(category_id: str, payload: CategoryUpdate) -> dict[str, Any]:
    db = get_db()
    category = db.categories.find_one({"_id": category_id})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if updates:
        db.categories.update_one({"_id": category_id}, {"$set": updates})
    category = db.categories.find_one({"_id": category_id})
    return {"success": True, "category": serialize_doc(category)}


@categories_router.delete("/{category_id}", dependencies=[Depends(require_management)])
def delete_category(category_id: str) -> dict[str, Any]:
    db = get_db()
    db.categories.delete_one({"_id": category_id})
    return {"success": True}


def _show_cashew_reference(row: dict[str, Any]) -> None:
    """Show the credited seedling photo without changing the saved listing."""
    if row.get("_id") != "AG-DRAFT-CASHEW-TREE" or row.get("status") != "Active":
        return
    placeholder = "/static/images/catalog/placeholder.svg"
    if any(row.get(key) not in (None, "", placeholder) for key in ("image", "image_url")):
        return
    row["image"] = "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Cashew_newly_grafted_seedlings.jpg/250px-Cashew_newly_grafted_seedlings.jpg"
    row["image_url"] = row["image"]
    credit = (
        "រូបយោងកូនស្វាយចន្ទី មិនមែនរូបស្តុកហាង។ "
        "Cashew newly grafted seedlings.jpg — Porto Neto, CC BY-SA 4.0. "
        "https://commons.wikimedia.org/wiki/File:Cashew_newly_grafted_seedlings.jpg "
        "https://creativecommons.org/licenses/by-sa/4.0/"
    )
    for key in ("description", "detail"):
        current = str(row.get(key) or "").strip()
        if credit not in current:
            row[key] = f"{current} {credit}".strip()


def _show_brahman_reference(row: dict[str, Any]) -> None:
    """Keep the credited reference photo available if its upload is gone."""
    if row.get("_id") != "AG-DRAFT-BRAHMAN" or row.get("status") != "Active":
        return
    lost_name = "f4b81b46-afc6-48b9-8dcc-eb8da0527117.jpg"
    replaceable = (None, "", "/static/images/catalog/placeholder.svg")
    if not (UPLOADS_DIR / lost_name).is_file():
        replaceable += (f"/uploads/{lost_name}",)
    if any(row.get(key) not in replaceable for key in ("image", "image_url")):
        return
    row["image"] = "https://upload.wikimedia.org/wikipedia/commons/6/62/Brahman_Baby.jpg"
    row["image_url"] = row["image"]
    credit = (
        "រូបយោង មិនមែនរូបស្តុកហាង។ "
        "Brahman Baby.jpg — Lea Maimone, CC BY-SA 2.0. "
        "https://commons.wikimedia.org/wiki/File:Brahman_Baby.jpg "
        "https://creativecommons.org/licenses/by-sa/2.0/"
    )
    for key in ("description", "detail"):
        current = str(row.get(key) or "").strip()
        if "Lea Maimone" not in current:
            row[key] = f"{current} {credit}".strip()


@lru_cache(maxsize=1)
def _catalog_reference_photos() -> dict[str, Any]:
    manifest = Path(__file__).resolve().parents[1] / "database" / "catalog_drafts" / "reference_photos.json"
    try:
        data = json.loads(manifest.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _show_catalog_reference(row: dict[str, Any]) -> None:
    """Keep credited catalog references when drafts go live without a photo."""
    sku = str(row.get("_id") or "")
    if row.get("status") != "Active" or not sku.startswith("AG-DRAFT-"):
        return
    placeholder = "/static/images/catalog/placeholder.svg"
    if any(row.get(key) not in (None, "", placeholder) for key in ("image", "image_url")):
        return
    record = _catalog_reference_photos().get(sku[3:])
    if not isinstance(record, list) or len(record) != 5 or not all(isinstance(x, str) for x in record):
        return
    image, source, author, license_name, license_url = record
    if not image.startswith(("https://", "/static/images/catalog-references/")):
        return
    if not source.startswith("https://") or not license_url.startswith("https://"):
        return
    row["image"] = row["image_url"] = image
    credit = f"រូបយោង មិនមែនរូបស្តុកហាង។ {author} · {license_name}. {source} {license_url}"
    for key in ("description", "detail"):
        current = str(row.get(key) or "").strip()
        if credit not in current:
            row[key] = f"{current} {credit}".strip()


_EQUIPMENT_PHOTO_REFERENCES = {
    "a2a6cb7ffb3242d8b407e0aaf2d9f19c": (
        "0704c1af-48af-43b9-a03e-f08d20bbf468.jpg",
        "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e6/Yellow_sticker_trap.jpg/1280px-Yellow_sticker_trap.jpg",
        "https://commons.wikimedia.org/wiki/File:Yellow_sticker_trap.jpg",
        "Yellow sticker trap.jpg · Wee Hong",
    ),
    "96ddc5947c0c4485802a7d94ef5d06d1": (
        "379c245b-a148-4dd6-96c9-9a251cebf55d.jpg",
        "https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/Net_pot.jpg/500px-Net_pot.jpg",
        "https://commons.wikimedia.org/wiki/File:Net_pot.jpg",
        "Net pot.jpg · Ekartha",
    ),
}


def _show_equipment_reference(row: dict[str, Any]) -> None:
    """Recover only these credited uploads, without overriding a seller's replacement."""
    ref = _EQUIPMENT_PHOTO_REFERENCES.get(str(row.get("_id")))
    if not ref or row.get("status") != "Active":
        return
    upload, image, source, author = ref
    path = f"/uploads/{upload}"
    if path not in (row.get("image"), row.get("image_url")):
        return
    if any(row.get(field) not in (None, "", path) for field in ("image", "image_url")):
        return
    if (UPLOADS_DIR / upload).is_file():
        return
    row["image"] = row["image_url"] = image
    if author not in str(row.get("detail") or ""):
        credit = (
            f"រូបយោង មិនមែនរូបស្តុកហាង។ {author} · CC BY-SA 4.0 · "
            f"{source} · https://creativecommons.org/licenses/by-sa/4.0/ "
            "(ប្ដូរតែទំហំរូប)"
        )
        row["detail"] = f"{str(row.get('detail') or '').strip()} {credit}".strip()


def _keep_existing_water_ph_photo(row: dict[str, Any]) -> None:
    """Keep the seller's already published public-domain reference after a redeploy."""
    if str(row.get("_id")) != "4fbbd9cdcce74f41b5fea1ed56621f09" or row.get("status") != "Active":
        return
    filename = "2188de17-01b6-44e3-8053-60822c06ad6a.jpg"
    path = "/uploads/" + filename
    current = (row.get("image"), row.get("image_url"))
    if path not in current or any(v not in (None, "", path) for v in current):
        return
    if not (UPLOADS_DIR / filename).is_file():
        row["image"] = row["image_url"] = "https://upload.wikimedia.org/wikipedia/commons/6/69/PH-meter.jpg"



def _keep_existing_calamansi_photo(row: dict[str, Any]) -> None:
    """Recover the credited CC0 seedling photo only if its original upload disappeared."""
    if str(row.get("_id")) != "AG-DRAFT-CALAMANSI" or row.get("status") != "Active":
        return
    filename = "75db43ab-46eb-4f8c-bdbf-5c2c7d246522.jpg"
    path = "/uploads/" + filename
    current = (row.get("image"), row.get("image_url"))
    if path not in current or any(v not in (None, "", path) for v in current):
        return
    if not (UPLOADS_DIR / filename).is_file():
        row["image"] = row["image_url"] = "/static/images/catalog-references/calamansi-seedling-inaturalist.jpg"


_EQUIPMENT_ILLUSTRATION_IDS = {
    "66de5842958d41f6b106a89f1ad49611": "pump",
    "0b41fabc77754729aa42cc8fe37f2016": "spray",
    "a2057380dca4471faf6cd5815c34c51d": "soil6",
    "99edf982bf9f4172bc7217d2455420d4": "ec",
    "52a278e8b78546c79fef08233c8c7c4e": "water7",
    "4bb05ae865ef4f79960affeeb56d6fbd": "watertimer",
    "ecae09d212234e93b121e51889969008": "timer",
    "a2924264ec0c4d1a92566679c1183c34": "soil2",
    "d94808ea1e3f4412a3b1d7c46185df45": "soil3",
    "edc2cda2b043494cbdf0fea6c40abbca": "roller",
    "6f925bb830a7474bb7a21d72b3e72b9b": "filmclip",
    "b5eb0e8f57f540f7b197f5e5964fca9e": "sponge",
    "04a2a3a355294ababfc085a3f7eea825": "tray",
    "AG-DRAFT-SUPPLY-TRANSPLANT-MAT": "mat",
    "AG-DRAFT-SUPPLY-TROUGH-SCRUB-BRUSH": "brush",
    "AG-DRAFT-SUPPLY-HOSE-GUIDE": "guide",
    "AG-DRAFT-SUPPLY-SEED-DISPENSER": "seeder",
    "AG-DRAFT-SUPPLY-WEEDER": "weeder",
}
_EQUIPMENT_ILLUSTRATION_NOTE = (
    "រូបគំនូរយោង មិនមែនរូបទំនិញពិត។ រូបរាងជាក់ស្តែងអាចខុសពីគំនូរ។"
)


def _show_equipment_illustration(row: dict[str, Any]) -> None:
    """Render an explicitly labeled drawing only for an approved active SKU with no photo."""
    illustration = _EQUIPMENT_ILLUSTRATION_IDS.get(str(row.get("_id")))
    if not illustration or row.get("status") != "Active":
        return
    if any(
        str(row.get(field) or "").strip() not in ("", "/static/images/catalog/placeholder.svg")
        for field in ("image", "image_url")
    ):
        return
    row["image"] = row["image_url"] = f"/static/images/equipment-illustrations/{illustration}.webp"
    for field in ("description", "detail"):
        current = str(row.get(field) or "").strip()
        if _EQUIPMENT_ILLUSTRATION_NOTE not in current:
            row[field] = f"{current} {_EQUIPMENT_ILLUSTRATION_NOTE}".strip()


@foods_router.get("")
def list_foods(
    category_id: Optional[str] = None,
    search: str = "",
    include_inactive: bool = False,
    user_id: Optional[str] = None,
) -> dict[str, Any]:
    db = get_db()
    query: dict[str, Any] = {}
    if not include_inactive:
        query["status"] = "Active"
    if category_id:
        query["category_id"] = category_id
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}},
        ]

    rows = list(db.foods.find(query).sort("created_at", DESCENDING))
    # Fetch categories in one read rather than opening one database connection
    # per category. This keeps public catalog loading fast over remote MySQL.
    category_ids = list({row["category_id"] for row in rows if row.get("category_id")})
    category_names = {
        category["_id"]: category["name"]
        for category in db.categories.find({"_id": {"$in": category_ids}})
    } if category_ids else {}
    for row in rows:
        category_id_for_row = row.get("category_id")
        row["category_name"] = category_names.get(category_id_for_row, "")
        _food_with_default_options(row)
        _show_cashew_reference(row)
        _show_brahman_reference(row)
        _show_catalog_reference(row)
        _show_equipment_reference(row)
        _keep_existing_water_ph_photo(row)
        _keep_existing_calamansi_photo(row)
        _show_equipment_illustration(row)

    if user_id:
        past_orders = list(
            db.orders.find({"user_id": user_id, "status": {"$in": ["Completed", "Delivered"]}})
            .sort("created_at", DESCENDING)
            .limit(20)
        )
        order_ids = [str(order.get("_id", "")) for order in past_orders if order.get("_id")]
        ordered_food_ids: dict[str, int] = {}
        if order_ids:
            for item in db.order_items.find({"order_id": {"$in": order_ids}}):
                fid = str(item.get("food_id") or "")
                if fid:
                    ordered_food_ids[fid] = ordered_food_ids.get(fid, 0) + int(item.get("qty") or 1)

        if ordered_food_ids:
            for row in rows:
                row["repeat_order_count"] = ordered_food_ids.get(str(row.get("_id")), 0)

            def sort_key(row: dict[str, Any]) -> tuple[int, str]:
                return (int(row.get("repeat_order_count") or 0), str(row.get("created_at") or ""))

            rows.sort(key=sort_key, reverse=True)

    return {"success": True, "foods": serialize_docs(rows)}


@foods_router.post("", dependencies=[Depends(require_management)])
async def create_food(request: Request) -> dict[str, Any]:
    data, image_file = await _read_food_payload(request)
    db = get_db()

    image_path = await _save_upload(image_file) or data.get("image_url") or data.get("image") or ""
    equipment = _is_equipment(data.get("category_id"))
    doc = {
        "_id": generate_object_id(),
        "category_id": str(data.get("category_id", "")),
        "name": str(data.get("name", "")),
        "description": str(data.get("description", "")),
        "price": _float(data.get("price")),
        "original_price": _optional_float(data.get("original_price")),
        "discount_percent": _float(data.get("discount_percent")),
        "delivery_time": str(data.get("delivery_time") or "5-20 min"),
        "stock": _int(data.get("stock")),
        "image": image_path,
        "detail": str(data.get("detail", "")),
        "status": str(data.get("status") or "Active"),
        "unit_type": str(data.get("unit_type") or ("គ្រឿង" if equipment else "kg")),
        "usage_instructions": str(data.get("usage_instructions") or ""),
        "safety_warnings": str(data.get("safety_warnings") or ""),
        "location": str(data.get("location") or "ភ្នំពេញ"),
        "variations": _parse_json_list(data.get("variations_json", data.get("variations")), [] if equipment else DEFAULT_VARIATIONS),
        "addons": _parse_json_list(data.get("addons_json", data.get("addons")), [] if equipment else DEFAULT_ADDONS),
        "rating": 0.0 if equipment else 5.0,
        "review_count": 0,
        "created_at": now_iso(),
    }
    if not doc["name"] or not doc["category_id"]:
        raise HTTPException(status_code=400, detail="Food name and category are required")

    db.foods.insert_one(doc)
    return {"success": True, "food": serialize_doc(doc)}


@foods_router.put("/{food_id}", dependencies=[Depends(require_management)])
async def update_food(food_id: str, request: Request) -> dict[str, Any]:
    data, image_file = await _read_food_payload(request)
    db = get_db()
    query = _id_query(food_id)
    food = db.foods.find_one(query)
    if not food:
        raise HTTPException(status_code=404, detail="Food not found")

    parsed = FoodUpdate(
        category_id=data.get("category_id"),
        name=data.get("name"),
        description=data.get("description"),
        price=_optional_float(data.get("price")),
        original_price=_optional_float(data.get("original_price")),
        discount_percent=_optional_float(data.get("discount_percent")),
        delivery_time=data.get("delivery_time"),
        stock=_int(data.get("stock")) if data.get("stock") not in (None, "") else None,
        image=data.get("image_url") or data.get("image"),
        detail=data.get("detail"),
        status=data.get("status"),
        unit_type=data.get("unit_type"),
        usage_instructions=data.get("usage_instructions"),
        safety_warnings=data.get("safety_warnings"),
        location=data.get("location"),
    )
    updates = {k: v for k, v in parsed.model_dump(exclude_unset=True).items() if v is not None}

    uploaded_image = await _save_upload(image_file)
    if uploaded_image:
        updates["image"] = uploaded_image
    equipment = _is_equipment(updates.get("category_id", food.get("category_id")))
    if "variations_json" in data or "variations" in data:
        updates["variations"] = _parse_json_list(data.get("variations_json", data.get("variations")), [] if equipment else DEFAULT_VARIATIONS)
    if "addons_json" in data or "addons" in data:
        updates["addons"] = _parse_json_list(data.get("addons_json", data.get("addons")), [] if equipment else DEFAULT_ADDONS)

    if updates:
        updates["updated_at"] = now_iso()
        db.foods.update_one(query, {"$set": updates})

    food = db.foods.find_one(query)
    if food:
        _food_with_default_options(food)
    return {"success": True, "food": serialize_doc(food)}


@foods_router.delete("/{food_id}", dependencies=[Depends(require_management)])
def delete_food(food_id: str) -> dict[str, Any]:
    db = get_db()
    result = db.foods.delete_one(_id_query(food_id))
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Food not found")
    return {"success": True}

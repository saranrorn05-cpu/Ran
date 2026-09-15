from __future__ import annotations

from typing import Any, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request
from pymongo import DESCENDING

from api.security import get_current_user, require_management
from database.database import generate_object_id, get_db, now_iso, serialize_doc, serialize_docs
from models.guide import GuideCreate, GuideUpdate

guides_router = APIRouter(prefix="/api/guides", tags=["guides"])


def _guide_id_query(guide_id: str) -> dict[str, Any]:
    queries: list[dict[str, Any]] = [{"_id": guide_id}]
    if ObjectId.is_valid(guide_id):
        queries.append({"_id": ObjectId(guide_id)})
    return {"$or": queries}


@guides_router.get("")
def list_guides(
    category_type: Optional[str] = None,
    search: str = "",
    include_drafts: bool = False,
) -> dict[str, Any]:
    db = get_db()
    query: dict[str, Any] = {}
    if not include_drafts:
        query["status"] = "Published"
    if category_type:
        query["category_type"] = category_type
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"content": {"$regex": search, "$options": "i"}},
            {"summary": {"$regex": search, "$options": "i"}},
        ]

    rows = list(db.guides.find(query).sort("created_at", DESCENDING))
    return {"success": True, "guides": serialize_docs(rows)}


@guides_router.get("/{guide_id}")
def get_guide(guide_id: str) -> dict[str, Any]:
    db = get_db()
    guide = db.guides.find_one(_guide_id_query(guide_id))
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")
    return {"success": True, "guide": serialize_doc(guide)}


@guides_router.post("", dependencies=[Depends(require_management)])
def create_guide(payload: GuideCreate, current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    db = get_db()
    doc = {
        "_id": generate_object_id(),
        "title": payload.title,
        "category_type": payload.category_type,
        "summary": payload.summary,
        "content": payload.content,
        "image": payload.image or "/static/img/hero-crop.jpg",
        "care_guidelines": payload.care_guidelines or [],
        "tags": payload.tags or [],
        "status": payload.status or "Published",
        "author_id": current_user.get("id") or current_user.get("_id"),
        "author_name": current_user.get("full_name") or current_user.get("name") or "Farm Specialist",
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    db.guides.insert_one(doc)
    return {"success": True, "guide": serialize_doc(doc)}


@guides_router.put("/{guide_id}", dependencies=[Depends(require_management)])
def update_guide(guide_id: str, payload: GuideUpdate) -> dict[str, Any]:
    db = get_db()
    query = _guide_id_query(guide_id)
    guide = db.guides.find_one(query)
    if not guide:
        raise HTTPException(status_code=404, detail="Guide not found")

    updates = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if updates:
        updates["updated_at"] = now_iso()
        db.guides.update_one(query, {"$set": updates})

    updated = db.guides.find_one(query)
    return {"success": True, "guide": serialize_doc(updated)}


@guides_router.delete("/{guide_id}", dependencies=[Depends(require_management)])
def delete_guide(guide_id: str) -> dict[str, Any]:
    db = get_db()
    res = db.guides.delete_one(_guide_id_query(guide_id))
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Guide not found")
    return {"success": True}


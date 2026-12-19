from __future__ import annotations

import json
import re
from functools import lru_cache
from typing import Any, Optional
from urllib.parse import parse_qs, urlsplit
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Request
from pymongo import DESCENDING
from pymongo.errors import DuplicateKeyError
from pydantic import BaseModel, Field

from api.security import get_current_user, require_admin, require_management
from config import BASE_DIR, STATIC_DIR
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
    archived_ids = [str(row["_id"]) for row in db.guides.find({"status": "Archived"})]
    return {
        "success": True,
        "guides": [_guide_preview(row) for row in serialize_docs(rows) if row.get("status") != "Archived"],
        "archived_ids": archived_ids,
    }


class GuideVideoEdit(BaseModel):
    youtube_url: str | None = Field(default=None, max_length=2048)
    title: str | None = Field(default=None, min_length=1, max_length=250)
    summary: str | None = Field(default=None, max_length=2000)
    content: str | None = Field(default=None, min_length=1, max_length=30000)
    category_type: str | None = Field(default=None, pattern=r"^(ដំណាំ|សត្វ)$")
    tags: list[str] | None = Field(default=None, max_length=50)
    care_guidelines: list[str] | None = Field(default=None, max_length=50)


def _guide_preview(doc: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in doc.items() if key not in {"video", "status_before_archive"}}


def _youtube_id(raw: str) -> str:
    try:
        parts = urlsplit(raw.strip())
    except ValueError:
        parts = None
    video_id = ""
    if parts and parts.scheme in {"http", "https"}:
        segments = parts.path.strip("/").split("/")
        if parts.netloc == "youtu.be" and len(segments) == 1:
            video_id = segments[0]
        elif parts.netloc in {"youtube.com", "www.youtube.com", "m.youtube.com"}:
            if parts.path == "/watch":
                video_id = parse_qs(parts.query).get("v", [""])[0]
            elif len(segments) == 2 and segments[0] in {"shorts", "live", "embed"}:
                video_id = segments[1]
    if not re.fullmatch(r"[A-Za-z0-9_-]{11}", video_id):
        raise HTTPException(status_code=422, detail="Enter a valid YouTube video link")
    return video_id


@lru_cache(maxsize=1)
def _bundled_lessons() -> dict[str, Any]:
    source = (STATIC_DIR / "js/customer/guide-lessons.js").read_text(encoding="utf-8")
    lessons, _ = json.JSONDecoder().raw_decode(source.split("=", 1)[1].lstrip())
    videos = json.loads((BASE_DIR / "database/guide_videos.json").read_text(encoding="utf-8"))
    return {lesson["id"]: {**lesson, "video": videos[lesson["id"]]} for lesson in lessons}


@guides_router.get("/admin/video-editor", dependencies=[Depends(require_admin)])
def list_video_editor_lessons() -> dict[str, Any]:
    lessons = dict(_bundled_lessons())
    for doc in serialize_docs(list(get_db().guides.find({}))):
        guide_id = str(doc.get("id") or doc["_id"])
        lessons[guide_id] = {**lessons.get(guide_id, {}), **doc}
    return {"guides": [
        {"id": key, **{field: value.get(field) for field in (
            "title", "video", "summary", "content", "category_type", "tags", "care_guidelines", "status"
        )}}
        for key, value in lessons.items()
    ]}


class GuideAdminCreate(GuideVideoEdit):
    title: str = Field(min_length=1, max_length=250)
    content: str = Field(min_length=1, max_length=30000)
    category_type: str = Field(pattern=r"^(ដំណាំ|សត្វ)$")


class GuideVisibility(BaseModel):
    archived: bool


@guides_router.post("/admin/video-editor", status_code=201)
def create_video_editor_lesson(
    payload: GuideAdminCreate, admin: dict[str, Any] = Depends(require_admin),
) -> dict[str, Any]:
    title, content = payload.title.strip(), payload.content.strip()
    if not title or not content:
        raise HTTPException(status_code=422, detail="A lesson needs a title and content")
    url = (payload.youtube_url or "").strip()
    video = {"id": _youtube_id(url), "title": title} if url else {}
    now = now_iso()
    doc = {
        "_id": generate_object_id(), "title": title, "content": content,
        "category_type": payload.category_type, "summary": (payload.summary or "").strip(),
        "tags": payload.tags or [], "care_guidelines": payload.care_guidelines or [],
        "video": video, "status": "Published",
        "author_id": str(admin.get("id") or admin.get("_id") or ""),
        "author_name": admin.get("full_name") or admin.get("name") or "Admin",
        "created_at": now, "updated_at": now,
    }
    get_db().guides.insert_one(doc)
    return {"success": True, "lesson": serialize_doc(doc)}


@guides_router.patch("/admin/video-editor/{guide_id}/visibility", dependencies=[Depends(require_admin)])
def set_video_editor_visibility(guide_id: str, payload: GuideVisibility) -> dict[str, Any]:
    guides = get_db().guides
    query = _guide_id_query(guide_id)
    existing = guides.find_one(query)
    bundled = _bundled_lessons().get(guide_id)
    if not existing and not bundled:
        raise HTTPException(status_code=404, detail="Guide not found")
    if existing and (existing.get("status") == "Archived") == payload.archived:
        return {"success": True, "status": existing.get("status")}
    status = "Archived" if payload.archived else (existing or {}).get("status_before_archive", "Published")
    updates = {"status": status, "updated_at": now_iso()}
    if payload.archived:
        updates["status_before_archive"] = (existing or bundled).get("status") or "Published"
    if existing:
        guides.update_one(query, {"$set": updates})
    else:
        initial = {key: value for key, value in bundled.items() if key != "id"}
        try:
            guides.insert_one({**initial, **updates, "_id": guide_id, "created_at": now_iso()})
        except DuplicateKeyError:
            raise HTTPException(status_code=409, detail="Lesson changed; refresh and try again")
    return {"success": True, "status": status}


@guides_router.put("/{guide_id}/video", dependencies=[Depends(require_admin)])
def set_guide_video(guide_id: str, payload: GuideVideoEdit) -> dict[str, Any]:
    guides = get_db().guides
    query = _guide_id_query(guide_id)
    existing = guides.find_one(query)
    bundled = _bundled_lessons().get(guide_id)
    if not existing and not bundled:
        raise HTTPException(status_code=404, detail="Guide not found")
    lesson = existing or bundled
    updates = payload.model_dump(exclude_unset=True, exclude_none=True, exclude={"youtube_url"})
    if any(not updates[field].strip() for field in ("title", "content") if field in updates):
        raise HTTPException(status_code=422, detail="A lesson needs a title and content")
    video = lesson.get("video") or (bundled or {}).get("video")
    if payload.youtube_url is not None:
        video = ({"id": _youtube_id(payload.youtube_url), "title": updates.get("title", lesson["title"])}
                 if payload.youtube_url.strip() else {})
        updates["video"] = video
    updates["updated_at"] = now_iso()
    if existing:
        guides.update_one(query, {"$set": updates})
    else:
        initial = {k: v for k, v in bundled.items() if k != "id"}
        try:
            guides.insert_one({**initial, **updates, "_id": guide_id, "created_at": now_iso()})
        except DuplicateKeyError:
            guides.update_one(query, {"$set": updates})
    return {"success": True, "video": video, "lesson": {**lesson, **updates}}


@guides_router.get("/{guide_id}/video", dependencies=[Depends(get_current_user)])
def view_guide_video(guide_id: str) -> dict[str, Any]:
    doc = get_db().guides.find_one(_guide_id_query(guide_id))
    fallback = _bundled_lessons().get(guide_id, {})
    if (doc and doc.get("status") != "Published") or (not doc and not fallback):
        raise HTTPException(status_code=404, detail="Guide not found")
    video = (doc or {}).get("video", fallback.get("video"))
    return {"video": video or None}


@guides_router.get("/{guide_id}")
def get_guide(guide_id: str) -> dict[str, Any]:
    db = get_db()
    guide = db.guides.find_one(_guide_id_query(guide_id))
    if not guide or guide.get("status") == "Archived":
        raise HTTPException(status_code=404, detail="Guide not found")
    return {"success": True, "guide": _guide_preview(serialize_doc(guide))}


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


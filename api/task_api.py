from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pymongo import DESCENDING

from api.security import get_current_user, require_roles
from database.database import (
    generate_object_id,
    get_db,
    now_iso,
    serialize_doc,
    serialize_docs,
)
from models.task import TaskCreateRequest, TaskStatusUpdateRequest, TaskUpdateRequest

router = APIRouter(prefix="/api/tasks", tags=["farm-tasks"])

TASK_STATUSES = ["Pending", "In Progress", "Completed", "Cancelled"]
TASK_TYPES = ["Watering", "Feeding", "Fertilizing", "Harvesting", "Pest Control", "Maintenance", "Inspection"]
TASK_PRIORITIES = ["Low", "Medium", "High", "Urgent"]


@router.get("")
def list_tasks(
    assigned_to: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    farm_id: Optional[str] = Query(None),
    task_type: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
) -> dict[str, Any]:
    db = get_db()
    query: dict[str, Any] = {}
    if assigned_to:
        query["$or"] = [{"assigned_to": assigned_to}, {"assigned_name": assigned_to}]
    if status:
        query["status"] = status
    if farm_id:
        query["farm_id"] = farm_id
    if task_type:
        query["task_type"] = task_type

    tasks = list(db.farm_tasks.find(query).sort("created_at", DESCENDING).limit(limit))
    return {"success": True, "tasks": serialize_docs(tasks), "count": len(tasks)}


@router.get("/my")
def my_tasks(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    user_id = str(current_user.get("_id") or current_user.get("id") or "")
    email = str(current_user.get("email") or "")
    name = str(current_user.get("name") or "")

    query = {
        "$or": [
            {"assigned_to": user_id},
            {"assigned_to": email},
            {"assigned_name": name},
            {"assigned_to": ""},  # Unassigned tasks also visible
        ]
    }
    tasks = list(db.farm_tasks.find(query).sort("created_at", DESCENDING).limit(150))
    serialized = serialize_docs(tasks)

    # Compute quick daily stats
    total = len(serialized)
    pending = sum(1 for t in serialized if t.get("status") == "Pending")
    in_progress = sum(1 for t in serialized if t.get("status") == "In Progress")
    completed = sum(1 for t in serialized if t.get("status") == "Completed")

    return {
        "success": True,
        "tasks": serialized,
        "stats": {
            "total": total,
            "pending": pending,
            "in_progress": in_progress,
            "completed": completed,
        },
        "user": {
            "id": user_id,
            "name": name,
            "email": email,
            "role_name": current_user.get("role_name"),
            "assigned_farm_id": current_user.get("assigned_farm_id", "farm001"),
        },
    }


@router.post("")
def create_task(
    payload: TaskCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    assigned_name = payload.assigned_name.strip()
    assigned_to = payload.assigned_to.strip()

    # If assigned_to provided without name, find user
    if assigned_to and not assigned_name:
        staff_user = db.users.find_one({"$or": [{"_id": assigned_to}, {"email": assigned_to}]})
        if staff_user:
            assigned_name = staff_user.get("name", "")

    task_doc = {
        "_id": generate_object_id(),
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "task_type": payload.task_type.strip() or "Watering",
        "assigned_to": assigned_to,
        "assigned_name": assigned_name,
        "farm_id": payload.farm_id.strip() or "farm001",
        "priority": payload.priority.strip() or "Medium",
        "due_date": payload.due_date.strip() or datetime.now().strftime("%Y-%m-%d"),
        "status": payload.status.strip() or "Pending",
        "created_by": str(current_user.get("_id") or current_user.get("id") or ""),
        "created_by_name": str(current_user.get("name") or ""),
        "created_at": now_iso(),
        "updated_at": now_iso(),
        "notes": "",
    }

    db.farm_tasks.insert_one(task_doc)

    # If assigned to a staff user, send a notification
    if assigned_to:
        db.notifications.insert_one({
            "_id": generate_object_id(),
            "user_id": assigned_to,
            "title": "កិច្ចការថ្មីត្រូវបានចាត់តាំង (New Farm Task)",
            "message": f"អ្នកត្រូវបានចាត់តាំងកិច្ចការ: {payload.title}",
            "task_id": task_doc["_id"],
            "is_read": 0,
            "created_at": now_iso(),
        })

    return {"success": True, "message": "Task created successfully", "task": serialize_doc(task_doc)}


@router.get("/{task_id}")
def get_task(task_id: str) -> dict[str, Any]:
    db = get_db()
    task = db.farm_tasks.find_one({"_id": task_id})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"success": True, "task": serialize_doc(task)}


@router.put("/{task_id}")
def update_task(
    task_id: str,
    payload: TaskUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    task = db.farm_tasks.find_one({"_id": task_id})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    update_fields: dict[str, Any] = {"updated_at": now_iso()}
    for key, val in payload.model_dump(exclude_unset=True).items():
        if val is not None:
            update_fields[key] = val

    db.farm_tasks.update_one({"_id": task_id}, {"$set": update_fields})
    updated = db.farm_tasks.find_one({"_id": task_id})
    return {"success": True, "message": "Task updated successfully", "task": serialize_doc(updated)}


@router.patch("/{task_id}/status")
def update_task_status(
    task_id: str,
    payload: TaskStatusUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    db = get_db()
    task = db.farm_tasks.find_one({"_id": task_id})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    new_status = payload.status.strip()
    if new_status not in TASK_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid status. Choose from: {', '.join(TASK_STATUSES)}")

    now = now_iso()
    update_data: dict[str, Any] = {
        "status": new_status,
        "updated_at": now,
    }
    if payload.notes:
        update_data["notes"] = payload.notes.strip()
    if new_status == "Completed":
        update_data["completed_at"] = now
        update_data["completed_by"] = str(current_user.get("name") or current_user.get("email") or "")

    db.farm_tasks.update_one({"_id": task_id}, {"$set": update_data})
    updated = db.farm_tasks.find_one({"_id": task_id})
    return {"success": True, "message": f"Task status updated to {new_status}", "task": serialize_doc(updated)}


@router.delete("/{task_id}")
def delete_task(
    task_id: str,
    _auth: dict[str, Any] = Depends(require_roles("admin", "farm manager", "farm owner", "restaurant")),
) -> dict[str, Any]:
    db = get_db()
    result = db.farm_tasks.delete_one({"_id": task_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"success": True, "message": "Task deleted successfully"}


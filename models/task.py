from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field


class TaskCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, description="Task title / Activity name")
    description: str = Field(default="", description="Detailed description or instructions")
    task_type: str = Field(default="Watering", description="Watering, Feeding, Fertilizing, Harvesting, Pest Control, Maintenance, Inspection")
    assigned_to: str = Field(default="", description="Staff user ID")
    assigned_name: str = Field(default="", description="Staff user full name")
    farm_id: str = Field(default="farm001", description="Farm identifier")
    priority: str = Field(default="Medium", description="Low, Medium, High, Urgent")
    due_date: str = Field(default="", description="Target completion date YYYY-MM-DD")
    status: str = Field(default="Pending", description="Pending, In Progress, Completed, Cancelled")


class TaskUpdateRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    task_type: Optional[str] = None
    assigned_to: Optional[str] = None
    assigned_name: Optional[str] = None
    farm_id: Optional[str] = None
    priority: Optional[str] = None
    due_date: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None


class TaskStatusUpdateRequest(BaseModel):
    status: str = Field(..., description="Pending, In Progress, Completed, Cancelled")
    notes: str = Field(default="", description="Work note or report by staff")


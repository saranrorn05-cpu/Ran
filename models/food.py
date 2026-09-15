from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field


class FoodBase(BaseModel):
    category_id: str = ""
    name: str
    description: str = ""
    price: float
    original_price: Optional[float] = None
    discount_percent: float = 0
    delivery_time: str = "5-20 min"
    stock: int = 0
    image: str = ""
    detail: str = ""
    status: str = "Active"
    unit_type: str = "kg"
    usage_instructions: str = ""
    safety_warnings: str = ""
    location: str = "ភ្នំពេញ"
    variations: list[dict] = Field(default_factory=list)
    addons: list[dict] = Field(default_factory=list)


class FoodUpdate(BaseModel):
    category_id: Optional[str] = None
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = None
    original_price: Optional[float] = None
    discount_percent: Optional[float] = None
    delivery_time: Optional[str] = None
    stock: Optional[int] = None
    image: Optional[str] = None
    detail: Optional[str] = None
    status: Optional[str] = None
    unit_type: Optional[str] = None
    usage_instructions: Optional[str] = None
    safety_warnings: Optional[str] = None
    location: Optional[str] = None
    variations: Optional[list[dict]] = None
    addons: Optional[list[dict]] = None

from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field


class GuideBase(BaseModel):
    title: str
    category_type: str = "ដំណាំ"  # "ដំណាំ" (Crops) or "សត្វ" (Livestock)
    summary: str = ""
    content: str
    image: str = ""
    care_guidelines: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    status: str = "Published"


class GuideCreate(GuideBase):
    pass


class GuideUpdate(BaseModel):
    title: Optional[str] = None
    category_type: Optional[str] = None
    summary: Optional[str] = None
    content: Optional[str] = None
    image: Optional[str] = None
    care_guidelines: Optional[list[str]] = None
    tags: Optional[list[str]] = None
    status: Optional[str] = None


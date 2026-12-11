from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field, model_validator


class SiteSectionOut(BaseModel):
    id: int
    section_key: str
    title: str
    content_json: Dict[str, Any]
    updated_at: Optional[datetime] = None
    model_config = {"from_attributes": True}


class SiteSectionUpdate(BaseModel):
    title: str
    content_json: Dict[str, Any]


class AlumniConversationCreate(BaseModel):
    author_name: str
    batch_and_degree: str
    quote: str
    is_featured: bool = True
    display_order: int = 0


class AlumniConversationUpdate(BaseModel):
    author_name: Optional[str] = None
    batch_and_degree: Optional[str] = None
    quote: Optional[str] = None
    is_featured: Optional[bool] = None
    display_order: Optional[int] = None


class AlumniConversationOut(BaseModel):
    id: int
    author_name: str
    batch_and_degree: str
    quote: str
    is_featured: bool
    display_order: int
    created_at: Optional[datetime] = None
    model_config = {"from_attributes": True}


class CampusEventCreate(BaseModel):
    title: str
    event_date: date
    category: str
    summary: str
    report_url: Optional[str] = None
    is_published: bool = True


class CampusEventUpdate(BaseModel):
    title: Optional[str] = None
    event_date: Optional[date] = None
    category: Optional[str] = None
    summary: Optional[str] = None
    report_url: Optional[str] = None
    is_published: Optional[bool] = None


class CampusEventOut(BaseModel):
    id: int
    title: str
    event_date: date
    category: str
    summary: str
    report_url: Optional[str] = None
    is_published: bool
    created_at: Optional[datetime] = None
    model_config = {"from_attributes": True}


class PortalDataResponse(BaseModel):
    sections: Dict[str, SiteSectionOut]
    events: List[CampusEventOut]
    conversations: List[AlumniConversationOut]


class HelpdeskInquiryCreate(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    srn: Optional[str] = Field(default=None, max_length=30)
    topic: str = Field(..., min_length=1, max_length=120)
    message: str = Field(..., min_length=5, max_length=3000)

    @model_validator(mode="before")
    @classmethod
    def strip_inputs(cls, raw: Any):
        if not isinstance(raw, dict):
            return raw
        cleaned = dict(raw)
        for field in ("full_name", "srn", "topic", "message"):
            if field in cleaned and isinstance(cleaned[field], str):
                cleaned[field] = cleaned[field].strip()
        if cleaned.get("srn") == "":
            cleaned["srn"] = None
        return cleaned


class HelpdeskInquiryUpdate(BaseModel):
    status: Optional[Literal["open", "resolved"]] = None
    admin_notes: Optional[str] = Field(default=None, max_length=2000)


class HelpdeskInquiryOut(BaseModel):
    id: int
    full_name: str
    email: str
    srn: Optional[str] = None
    topic: str
    message: str
    status: str
    admin_notes: Optional[str] = None
    created_at: Optional[datetime] = None
    model_config = {"from_attributes": True}


class HelpdeskInquiryAdminListOut(BaseModel):
    items: List[HelpdeskInquiryOut]
    open_count: int
    total: int

from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime


class ReferralPostCreate(BaseModel):
    company: str
    role_title: str
    job_type: str  # "Internship" or "Full-Time"
    apply_link_or_email: str
    description: str


class ReferralPostUpdate(BaseModel):
    company: Optional[str] = None
    role_title: Optional[str] = None
    job_type: Optional[str] = None
    apply_link_or_email: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class ReferralPostOut(BaseModel):
    id: int
    alumni_id: int
    company: str
    role_title: str
    job_type: str
    apply_link_or_email: str
    description: str
    created_at: datetime
    is_active: bool

    alumni_name: Optional[str] = None
    alumni_srn: Optional[str] = None
    alumni_program: Optional[str] = None
    alumni_batch_year: Optional[int] = None
    alumni_linkedin_url: Optional[str] = None

    model_config = {"from_attributes": True}


class ReferralPaginatedResponse(BaseModel):
    items: List[ReferralPostOut]
    total: int
    page: int
    size: int
    pages: int
    model_config = {"from_attributes": True}

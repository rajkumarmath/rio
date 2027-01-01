from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import date, datetime
from app.schemas.alumni import DepartmentPublic, GraduationBatchPublic, EmploymentHistoryPublic, EducationHistoryPublic


# For creating or updating Alumni via Admin Panel
class AlumniCreateUpdate(BaseModel):
    srn: Optional[str] = Field(default=None, max_length=30)
    name: Optional[str] = Field(default=None, max_length=120)
    first_name: str = Field(..., min_length=1, max_length=50)
    last_name: str = Field(default="", max_length=50)
    section: Optional[str] = Field(default=None, max_length=20)
    program: Optional[str] = Field(default=None, max_length=50)
    batch_year: Optional[int] = None
    email: EmailStr
    reva_email: Optional[str] = Field(default=None, max_length=120)
    personal_email: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    contact_no: Optional[str] = Field(default=None, max_length=30)
    dob: Optional[date] = None
    permanent_address: Optional[str] = Field(default=None, max_length=500)
    city: Optional[str] = Field(default=None, max_length=100)
    location: Optional[str] = Field(default=None, max_length=100)
    company: Optional[str] = Field(default=None, max_length=150)
    job_role: Optional[str] = Field(default=None, max_length=150)
    package_lpa: Optional[float] = None
    bio: Optional[str] = Field(default=None, max_length=1000)
    linkedin_url: Optional[str] = Field(default=None, max_length=255)
    github_url: Optional[str] = Field(default=None, max_length=255)
    avatar_url: Optional[str] = Field(default=None, max_length=150000)
    github_username: Optional[str] = None
    github_avatar_url: Optional[str] = None
    github_bio: Optional[str] = None
    github_repos_count: Optional[int] = None
    github_followers: Optional[int] = None
    github_top_languages: Optional[List[str]] = []
    github_last_synced_at: Optional[datetime] = None
    linkedin_headline: Optional[str] = None
    linkedin_skills: Optional[List[str]] = []
    linkedin_experience_summary: Optional[str] = None
    linkedin_last_synced_at: Optional[datetime] = None
    is_claimed: Optional[bool] = False
    is_mentor: Optional[bool] = False
    open_to_mentor: Optional[bool] = False
    mentorship_topics: Optional[List[str]] = None
    show_package: Optional[bool] = False
    show_personal_email: Optional[bool] = False
    show_city: Optional[bool] = True

    department_id: Optional[int] = None
    batch_id: Optional[int] = None


class AlumniAdminResponse(BaseModel):
    id: int
    srn: Optional[str] = None
    name: Optional[str] = None
    first_name: str
    last_name: str
    section: Optional[str] = None
    program: Optional[str] = None
    batch_year: Optional[int] = None
    email: str
    reva_email: Optional[str] = None
    personal_email: Optional[str] = None
    phone: Optional[str] = None
    contact_no: Optional[str] = None
    dob: Optional[date] = None
    permanent_address: Optional[str] = None
    city: Optional[str] = None
    location: Optional[str] = None
    company: Optional[str] = None
    job_role: Optional[str] = None
    package_lpa: Optional[float] = None
    bio: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    avatar_url: Optional[str] = None
    github_username: Optional[str] = None
    github_avatar_url: Optional[str] = None
    github_bio: Optional[str] = None
    github_repos_count: Optional[int] = None
    github_followers: Optional[int] = None
    github_top_languages: Optional[List[str]] = []
    github_last_synced_at: Optional[datetime] = None
    linkedin_headline: Optional[str] = None
    linkedin_skills: Optional[List[str]] = []
    linkedin_experience_summary: Optional[str] = None
    linkedin_last_synced_at: Optional[datetime] = None
    is_claimed: bool = False
    is_mentor: bool = False
    open_to_mentor: bool = False
    mentorship_topics: Optional[List[str]] = []
    show_package: bool = False
    show_personal_email: bool = False
    show_city: bool = True

    department: Optional[DepartmentPublic] = None
    batch: Optional[GraduationBatchPublic] = None

    employment_history: List[EmploymentHistoryPublic] = []
    education_history: List[EducationHistoryPublic] = []

    model_config = {"from_attributes": True}


class AlumniAdminPaginatedResponse(BaseModel):
    items: List[AlumniAdminResponse]
    total: int
    page: int
    limit: int
    size: int
    total_pages: int
    pages: int
    model_config = {"from_attributes": True}


class AlumniAdminListItem(BaseModel):
    id: int
    srn: Optional[str] = None
    name: Optional[str] = None
    first_name: str
    last_name: str
    section: Optional[str] = None
    program: Optional[str] = None
    batch_year: Optional[int] = None
    email: str
    reva_email: Optional[str] = None
    personal_email: Optional[str] = None
    phone: Optional[str] = None
    contact_no: Optional[str] = None
    company: Optional[str] = None
    job_role: Optional[str] = None
    package_lpa: Optional[float] = None
    city: Optional[str] = None
    is_claimed: bool = False
    open_to_mentor: bool = False
    has_avatar: bool = False
    model_config = {"from_attributes": True}


class AlumniAdminListPaginatedResponse(BaseModel):
    items: List[AlumniAdminListItem]
    total: int
    page: int
    limit: int
    size: int
    total_pages: int
    pages: int
    model_config = {"from_attributes": True}

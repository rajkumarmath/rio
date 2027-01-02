from pydantic import BaseModel, Field, model_validator
from typing import Any, List, Optional, Union
from datetime import date, datetime


class DepartmentPublic(BaseModel):
    name: str
    code: Optional[str] = None
    model_config = {"from_attributes": True}


class GraduationBatchPublic(BaseModel):
    year: int
    model_config = {"from_attributes": True}


class EmploymentHistoryPublic(BaseModel):
    company: str
    title: str
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    is_current: bool
    model_config = {"from_attributes": True}


class EducationHistoryPublic(BaseModel):
    degree: str
    field_of_study: str
    institution: str
    start_year: Optional[int] = None
    end_year: Optional[int] = None
    model_config = {"from_attributes": True}


class AlumniPublicOut(BaseModel):
    """
    Strict public response schema:
    MUST NEVER return contact_no, dob, personal_email, reva_email, email, phone, or permanent_address.
    Respects show_package and show_city toggles.
    """
    id: int
    srn: Optional[str] = None
    name: Optional[str] = None
    first_name: str
    last_name: str
    section: Optional[str] = None
    program: Optional[str] = None
    batch_year: Optional[int] = None

    company: Optional[str] = None
    job_role: Optional[str] = None
    package_lpa: Optional[float] = None
    city: Optional[str] = None
    location: Optional[str] = None
    bio: Optional[str] = None
    personal_email: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    avatar_url: Optional[str] = None

    # Public GitHub & LinkedIn non-PII enrichment metadata
    github_username: Optional[str] = None
    github_avatar_url: Optional[str] = Field(default=None, exclude=True)
    github_bio: Optional[str] = None
    github_repos_count: Optional[int] = None
    github_followers: Optional[int] = None
    github_top_languages: Optional[List[str]] = []
    linkedin_headline: Optional[str] = None
    linkedin_skills: Optional[List[str]] = []
    linkedin_experience_summary: Optional[str] = None

    contact_email: Optional[str] = None
    contact_gmail: Optional[str] = None
    personal_email: Optional[str] = Field(default=None, exclude=True)
    reva_email: Optional[str] = Field(default=None, exclude=True)
    show_personal_email: bool = Field(default=False, exclude=True)

    is_claimed: bool = False
    consent_status: str = "pending_consent"
    is_mentor: bool = False
    open_to_mentor: bool = False
    mentorship_topics: Optional[List[str]] = []

    show_package: bool = False
    show_city: bool = True

    department: Optional[DepartmentPublic] = None
    batch: Optional[GraduationBatchPublic] = None

    employment_history: List[EmploymentHistoryPublic] = []
    education_history: List[EducationHistoryPublic] = []

    model_config = {"from_attributes": True}

    @model_validator(mode="after")
    def enforce_public_privacy(self):
        if not self.name:
            self.name = f"{self.first_name} {self.last_name}".strip()
        if not self.show_package:
            self.package_lpa = None
        if not self.show_city:
            self.city = None
            self.location = None
        elif not self.city and self.location:
            self.city = self.location
        if self.mentorship_topics is None:
            self.mentorship_topics = []
        if self.github_top_languages is None:
            self.github_top_languages = []
        if self.linkedin_skills is None:
            self.linkedin_skills = []
        raw_avatar = self.avatar_url.strip() if (self.avatar_url and self.avatar_url.strip()) else None
        if raw_avatar and "avatars.githubusercontent.com" in raw_avatar.lower():
            raw_avatar = None
        self.avatar_url = raw_avatar
        if self.is_claimed and (self.show_personal_email is not False):
            resolved_contact = (self.personal_email or self.reva_email or "").strip() or None
        else:
            resolved_contact = None
        self.contact_email = resolved_contact
        self.contact_gmail = resolved_contact
        self.consent_status = "consented" if self.is_claimed else "pending_consent"
        # Sync legacy is_mentor with open_to_mentor
        mentor_flag = bool(self.open_to_mentor or self.is_mentor)
        self.open_to_mentor = mentor_flag
        self.is_mentor = mentor_flag
        return self


# Backward compatibility alias
AlumniPublic = AlumniPublicOut


class AlumniAuthenticatedOut(AlumniPublicOut):
    """
    Visible to signed-in alumni/students:
    Includes institutional reva_email and conditionally personal_email (if show_personal_email == True).
    Still NEVER exposes contact_no, dob, or permanent_address.
    """
    reva_email: Optional[str] = None
    personal_email: Optional[str] = None
    show_personal_email: bool = False

    @model_validator(mode="after")
    def enforce_authenticated_privacy(self):
        if not self.show_personal_email:
            self.personal_email = None
        return self


class AlumniPrivateSelfOut(BaseModel):
    """
    Full profile schema strictly for the authenticated profile owner or Admin.
    """
    id: int
    srn: Optional[str] = None
    name: Optional[str] = None
    first_name: str
    last_name: str
    section: Optional[str] = None
    program: Optional[str] = None
    batch_year: Optional[int] = None

    email: Optional[str] = None
    reva_email: Optional[str] = None
    personal_email: Optional[str] = None
    contact_no: Optional[str] = None
    phone: Optional[str] = None
    dob: Optional[date] = None
    permanent_address: Optional[str] = None
    city: Optional[str] = None
    location: Optional[str] = None

    company: Optional[str] = None
    job_role: Optional[str] = None
    package_lpa: Optional[float] = None
    bio: Optional[str] = None
    personal_email: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    avatar_url: Optional[str] = None
    github_username: Optional[str] = None
    github_avatar_url: Optional[str] = Field(default=None, exclude=True)
    github_bio: Optional[str] = None
    github_repos_count: Optional[int] = None
    github_followers: Optional[int] = None
    github_top_languages: Optional[List[str]] = []
    github_last_synced_at: Optional[datetime] = None
    linkedin_headline: Optional[str] = None
    linkedin_skills: Optional[List[str]] = []
    linkedin_experience_summary: Optional[str] = None
    linkedin_last_synced_at: Optional[datetime] = None
    contact_email: Optional[str] = None
    contact_gmail: Optional[str] = None

    is_claimed: bool = False
    consent_status: str = "pending_consent"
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

    @model_validator(mode="after")
    def normalize_fields(self):
        if not self.name:
            self.name = f"{self.first_name} {self.last_name}".strip()
        if self.mentorship_topics is None:
            self.mentorship_topics = []
        if self.github_top_languages is None:
            self.github_top_languages = []
        if self.linkedin_skills is None:
            self.linkedin_skills = []
        raw_avatar = self.avatar_url.strip() if (self.avatar_url and self.avatar_url.strip()) else None
        if raw_avatar and "avatars.githubusercontent.com" in raw_avatar.lower():
            raw_avatar = None
        self.avatar_url = raw_avatar
        if self.is_claimed and (self.show_personal_email is not False):
            resolved_contact = (self.personal_email or self.reva_email or "").strip() or None
        else:
            resolved_contact = None
        self.contact_email = resolved_contact
        self.contact_gmail = resolved_contact
        mentor_flag = bool(self.open_to_mentor or self.is_mentor)
        self.open_to_mentor = mentor_flag
        self.is_mentor = mentor_flag
        return self


AlumniAdminOut = AlumniPrivateSelfOut


class AlumniProfileUpdate(BaseModel):
    first_name: Optional[str] = Field(default=None, max_length=50)
    last_name: Optional[str] = Field(default=None, max_length=50)
    name: Optional[str] = Field(default=None, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    contact_no: Optional[str] = Field(default=None, max_length=30)
    location: Optional[str] = Field(default=None, max_length=100)
    city: Optional[str] = Field(default=None, max_length=100)
    bio: Optional[str] = Field(default=None, max_length=1000)
    personal_email: Optional[str] = Field(default=None, max_length=120)
    linkedin_url: Optional[str] = Field(default=None, max_length=255)
    github_url: Optional[str] = Field(default=None, max_length=255)
    avatar_url: Optional[str] = Field(default=None, max_length=150000)
    package_lpa: Optional[float] = None
    is_mentor: Optional[bool] = None
    open_to_mentor: Optional[bool] = None
    mentorship_topics: Optional[List[str]] = None
    company: Optional[str] = Field(default=None, max_length=150)
    job_role: Optional[str] = Field(default=None, max_length=150)
    title: Optional[str] = Field(default=None, max_length=150)
    show_package: Optional[bool] = None
    show_personal_email: Optional[bool] = None
    show_city: Optional[bool] = None

    @model_validator(mode="before")
    @classmethod
    def coerce_empty_strings_to_none(cls, raw: Any):
        if not isinstance(raw, dict):
            return raw
        nullable_fields = (
            "package_lpa",
            "personal_email",
            "linkedin_url",
            "github_url",
            "avatar_url",
            "company",
            "job_role",
            "title",
            "city",
            "location",
            "bio",
            "contact_no",
            "phone",
        )
        cleaned = dict(raw)
        for field_name in nullable_fields:
            if field_name in cleaned and isinstance(cleaned[field_name], str):
                if cleaned[field_name].strip() == "":
                    cleaned[field_name] = None
        return cleaned

    @model_validator(mode="after")
    def validate_safe_avatar_scheme(self):
        if self.avatar_url:
            val = self.avatar_url.strip()
            lower_val = val.lower()
            if lower_val.startswith("data:image/svg+xml"):
                raise ValueError("SVG data URIs are not permitted for avatar_url.")
            if not (lower_val.startswith("data:image/") or lower_val.startswith("https://")):
                raise ValueError("avatar_url must start with 'data:image/' or 'https://'.")
            self.avatar_url = val
        return self


class GitHubSyncRequest(BaseModel):
    github_url_or_username: str = Field(..., min_length=1, max_length=255)
    overwrite_existing: bool = False


class LinkedInSyncRequest(BaseModel):
    linkedin_url: str = Field(..., min_length=1, max_length=255)
    profile_text_or_headline: Optional[str] = Field(default=None, max_length=3000)
    fallback_text: Optional[str] = Field(default=None, max_length=3000)
    overwrite_existing: bool = False


class AlumniPaginatedResponse(BaseModel):
    items: List[Union[AlumniAuthenticatedOut, AlumniPublicOut]]
    total: int
    page: int
    limit: int
    size: int
    total_pages: int
    pages: int
    next_cursor: Optional[int] = None
    model_config = {"from_attributes": True}

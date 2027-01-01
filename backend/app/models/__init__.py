from sqlalchemy import Column, Integer, String, Text, Date, DateTime, ForeignKey, Boolean, Float, JSON, Index
from sqlalchemy.dialects.postgresql import TSVECTOR
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy.types import TypeDecorator
from app.database import Base


class TSVectorType(TypeDecorator):
    """Cross-dialect tsvector type (PostgreSQL TSVECTOR, SQLite Text fallback for tests)."""
    impl = Text
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(TSVECTOR())
        return dialect.type_descriptor(Text())

class AdministrativeUser(Base):
    __tablename__ = "administrative_users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    announcements = relationship("Announcement", back_populates="author")
    audit_logs = relationship("AuditLog", back_populates="admin")

AdminUser = AdministrativeUser

class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    code = Column(String(20), unique=True, nullable=False)

    alumni = relationship("AlumniProfile", back_populates="department")

class GraduationBatch(Base):
    __tablename__ = "graduation_batches"

    id = Column(Integer, primary_key=True, index=True)
    year = Column(Integer, unique=True, index=True, nullable=False)

    alumni = relationship("AlumniProfile", back_populates="batch")

class AlumniProfile(Base):
    __tablename__ = "alumni_profiles"

    id = Column(Integer, primary_key=True, index=True)
    srn = Column(String(30), unique=True, index=True, nullable=True)
    name = Column(String(120), nullable=True)
    first_name = Column(String(50), nullable=False)
    last_name = Column(String(50), nullable=False, default="")
    section = Column(String(20), nullable=True)
    program = Column(String(50), index=True, nullable=True)
    batch_year = Column(Integer, index=True, nullable=True)

    # Contact & PII fields (protected by tiered response schemas)
    email = Column(String(120), unique=True, index=True, nullable=False)
    reva_email = Column(String(120), index=True, nullable=True)
    personal_email = Column(String(120), index=True, nullable=True)
    contact_no = Column(String(30), nullable=True)
    phone = Column(String(30), nullable=True)
    dob = Column(Date, nullable=True)
    permanent_address = Column(Text, nullable=True)
    city = Column(String(100), nullable=True)
    location = Column(String(100), nullable=True)

    # Career & Engagement fields
    company = Column(String(150), index=True, nullable=True)
    job_role = Column(String(120), nullable=True)
    package_lpa = Column(Float, nullable=True)
    bio = Column(Text, nullable=True)
    linkedin_url = Column(String(255), nullable=True)
    github_url = Column(String(255), nullable=True)
    avatar_url = Column(Text, nullable=True)

    # GitHub & LinkedIn Profile Enrichment
    github_username = Column(String(100), index=True, nullable=True)
    github_avatar_url = Column(String(500), nullable=True)
    github_bio = Column(Text, nullable=True)
    github_repos_count = Column(Integer, nullable=True)
    github_followers = Column(Integer, nullable=True)
    github_top_languages = Column(JSON, nullable=True)
    github_last_synced_at = Column(DateTime(timezone=True), nullable=True)

    linkedin_headline = Column(String(255), nullable=True)
    linkedin_skills = Column(JSON, nullable=True)
    linkedin_experience_summary = Column(Text, nullable=True)
    linkedin_last_synced_at = Column(DateTime(timezone=True), nullable=True)

    # Authentication & OTP Claim Verification
    password_hash = Column(String(255), nullable=True)
    is_claimed = Column(Boolean, default=False, nullable=False)
    claim_otp_hash = Column(String(255), nullable=True)
    claim_otp_expires_at = Column(DateTime(timezone=True), nullable=True)

    # Mentorship & Tiered Privacy Toggles
    is_mentor = Column(Boolean, default=False, nullable=False)
    open_to_mentor = Column(Boolean, default=False, index=True, nullable=False)
    mentorship_topics = Column(JSON, nullable=True)
    show_package = Column(Boolean, default=False, nullable=False)
    show_personal_email = Column(Boolean, default=False, nullable=False)
    show_city = Column(Boolean, default=True, nullable=False)

    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True)
    batch_id = Column(Integer, ForeignKey("graduation_batches.id"), nullable=True)
    search_vector = Column(TSVectorType, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    department = relationship("Department", back_populates="alumni")
    batch = relationship("GraduationBatch", back_populates="alumni")
    education_history = relationship("EducationHistory", back_populates="alumni", cascade="all, delete-orphan")
    employment_history = relationship("EmploymentHistory", back_populates="alumni", cascade="all, delete-orphan")
    referrals = relationship("ReferralPost", back_populates="alumni", cascade="all, delete-orphan")
    avatar_record = relationship("AlumniAvatar", back_populates="alumni", uselist=False, cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_alumni_program_batch_year", "program", "batch_year"),
    )

Alumni = AlumniProfile

class EducationHistory(Base):
    __tablename__ = "education_history"

    id = Column(Integer, primary_key=True, index=True)
    alumni_id = Column(Integer, ForeignKey("alumni_profiles.id"), nullable=False)
    degree = Column(String(100), nullable=False)
    field_of_study = Column(String(100), nullable=False)
    institution = Column(String(150), nullable=False)
    start_year = Column(Integer)
    end_year = Column(Integer)

    alumni = relationship("AlumniProfile", back_populates="education_history")

class EmploymentHistory(Base):
    __tablename__ = "employment_history"

    id = Column(Integer, primary_key=True, index=True)
    alumni_id = Column(Integer, ForeignKey("alumni_profiles.id"), nullable=False)
    company = Column(String(150), nullable=False)
    title = Column(String(100), nullable=False)
    start_date = Column(Date)
    end_date = Column(Date)
    is_current = Column(Boolean, default=False)

    alumni = relationship("AlumniProfile", back_populates="employment_history")

class ReferralPost(Base):
    __tablename__ = "referral_posts"

    id = Column(Integer, primary_key=True, index=True)
    alumni_id = Column(Integer, ForeignKey("alumni_profiles.id"), nullable=False, index=True)
    company = Column(String(150), nullable=False, index=True)
    role_title = Column(String(150), nullable=False)
    job_type = Column(String(50), nullable=False)  # "Internship" or "Full-Time"
    apply_link_or_email = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    is_active = Column(Boolean, default=True, nullable=False)
    search_vector = Column(TSVectorType, nullable=True)

    alumni = relationship("AlumniProfile", back_populates="referrals")

class Announcement(Base):
    __tablename__ = "announcements"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    content = Column(Text, nullable=False)
    posted_by = Column(Integer, ForeignKey("administrative_users.id"), nullable=False)
    posted_at = Column(DateTime(timezone=True), server_default=func.now())
    is_published = Column(Boolean, default=True)

    author = relationship("AdministrativeUser", back_populates="announcements")

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    admin_id = Column(Integer, ForeignKey("administrative_users.id"), nullable=True)
    actor_id = Column(String(64), nullable=True, index=True)
    actor_role = Column(String(30), nullable=True, index=True)
    action = Column(String(80), nullable=False)  # e.g. "CREATE_ALUMNI", "BULK_DELETE_ALUMNI", "ADMIN_LOGIN_FAILED"
    target_table = Column(String(60), nullable=False)
    target_entity = Column(String(60), nullable=True, index=True)
    target_id = Column(Integer, nullable=True)
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    details = Column(JSON, nullable=True)
    details_json = Column(JSON, nullable=True)
    ip_address = Column(String(64), nullable=True)

    admin = relationship("AdministrativeUser", back_populates="audit_logs")


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), nullable=False, index=True)
    token_hash = Column(String(128), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class SiteSectionContent(Base):
    __tablename__ = "site_section_contents"

    id = Column(Integer, primary_key=True, index=True)
    section_key = Column(String(60), unique=True, index=True, nullable=False)
    title = Column(String(200), nullable=False)
    content_json = Column(JSON, nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class AlumniConversation(Base):
    __tablename__ = "alumni_conversations"

    id = Column(Integer, primary_key=True, index=True)
    author_name = Column(String(120), nullable=False)
    batch_and_degree = Column(String(150), nullable=False)
    quote = Column(Text, nullable=False)
    is_featured = Column(Boolean, default=True, nullable=False)
    display_order = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class CampusEvent(Base):
    __tablename__ = "campus_events"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    event_date = Column(Date, nullable=False)
    category = Column(String(60), nullable=False)  # "Alumni Talk", "Induction", "Reunion", "Workshop"
    summary = Column(Text, nullable=False)
    report_url = Column(String(500), nullable=True)
    is_published = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AlumniAvatar(Base):
    __tablename__ = "alumni_avatars"

    id = Column(Integer, primary_key=True, index=True)
    alumni_id = Column(
        Integer,
        ForeignKey("alumni_profiles.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    mime_type = Column(String(50), nullable=False)
    base64_data = Column(Text, nullable=False)
    file_size_bytes = Column(Integer, nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    alumni = relationship("AlumniProfile", back_populates="avatar_record")


class HelpdeskInquiry(Base):
    __tablename__ = "helpdesk_inquiries"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(150), nullable=False)
    srn = Column(String(30), nullable=True, index=True)
    topic = Column(String(120), nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String(20), nullable=False, default="open", index=True)
    admin_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

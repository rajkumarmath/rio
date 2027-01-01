import math
from fastapi import APIRouter, Depends, Query, HTTPException, Request, status, Body
from pydantic import BaseModel
from sqlalchemy.orm import Session, load_only
from sqlalchemy import or_, func
from typing import Optional

from app.core.cache import invalidate_alumni_caches
from app.database import get_db
from app.models import (
    AlumniProfile,
    AlumniAvatar,
    AdministrativeUser,
    ReferralPost,
    EmploymentHistory,
    EducationHistory,
)
from app.schemas.admin_alumni import (
    AlumniAdminPaginatedResponse,
    AlumniAdminListPaginatedResponse,
    AlumniAdminListItem,
    AlumniAdminResponse,
    AlumniCreateUpdate,
)
from app.schemas.alumni import LinkedInSyncRequest
from app.api.deps import get_current_admin
from app.services.audit import record_audit_log, get_client_ip
from app.services.profile_enrichment import (
    fetch_github_profile,
    sync_github_to_profile,
    fetch_and_parse_linkedin,
    normalize_linkedin_url,
)

router = APIRouter()


class BulkDeleteRequest(BaseModel):
    confirm_phrase: str


@router.get("/", response_model=AlumniAdminListPaginatedResponse)
def list_alumni_admin(
    page: int = Query(1, ge=1),
    limit: Optional[int] = Query(None, ge=1, le=200),
    size: Optional[int] = Query(None, ge=1, le=200),
    search: Optional[str] = None,
    q: Optional[str] = None,
    program: Optional[str] = None,
    section: Optional[str] = None,
    placement_status: Optional[str] = None,
    claimed_status: Optional[str] = None,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    effective_limit = limit if isinstance(limit, int) else (size if isinstance(size, int) else 25)
    search_term = (search or q or "").strip()

    query = db.query(AlumniProfile)

    if search_term:
        pat = f"%{search_term}%"
        query = query.filter(
            or_(
                AlumniProfile.name.ilike(pat),
                AlumniProfile.first_name.ilike(pat),
                AlumniProfile.last_name.ilike(pat),
                AlumniProfile.srn.ilike(pat),
                AlumniProfile.reva_email.ilike(pat),
                AlumniProfile.personal_email.ilike(pat),
                AlumniProfile.email.ilike(pat),
                AlumniProfile.company.ilike(pat),
                AlumniProfile.contact_no.ilike(pat),
            )
        )

    if program and program.strip() and program.strip().lower() != "all":
        prog_clean = program.strip()
        if prog_clean.upper() in ("AIDS", "AI&DS"):
            query = query.filter(
                or_(
                    AlumniProfile.program.ilike("%AI&DS%"),
                    AlumniProfile.program.ilike("%AIDS%"),
                )
            )
        else:
            query = query.filter(AlumniProfile.program.ilike(f"%{prog_clean}%"))

    if section and section.strip() and section.strip().lower() != "all":
        query = query.filter(func.upper(AlumniProfile.section) == section.strip().upper())

    if placement_status and placement_status.strip().lower() != "all":
        ps = placement_status.strip().lower()
        if ps == "placed":
            query = query.filter(AlumniProfile.company.isnot(None), AlumniProfile.company != "")
        elif ps == "unplaced":
            query = query.filter(or_(AlumniProfile.company.is_(None), AlumniProfile.company == ""))

    if claimed_status and claimed_status.strip().lower() != "all":
        cs = claimed_status.strip().lower()
        if cs == "claimed":
            query = query.filter(AlumniProfile.is_claimed == True)
        elif cs == "unclaimed":
            query = query.filter(AlumniProfile.is_claimed == False)

    total = query.count()
    pages = math.ceil(total / effective_limit) if total > 0 else 0

    offset = (page - 1) * effective_limit
    # Select only lightweight scalar columns (omit Base64 avatar blobs and avoid N+1 relationship loads)
    rows = (
        query.options(
            load_only(
                AlumniProfile.id,
                AlumniProfile.srn,
                AlumniProfile.name,
                AlumniProfile.first_name,
                AlumniProfile.last_name,
                AlumniProfile.section,
                AlumniProfile.program,
                AlumniProfile.batch_year,
                AlumniProfile.email,
                AlumniProfile.reva_email,
                AlumniProfile.personal_email,
                AlumniProfile.phone,
                AlumniProfile.contact_no,
                AlumniProfile.company,
                AlumniProfile.job_role,
                AlumniProfile.package_lpa,
                AlumniProfile.city,
                AlumniProfile.is_claimed,
                AlumniProfile.open_to_mentor,
            )
        )
        .order_by(AlumniProfile.id.desc())
        .offset(offset)
        .limit(effective_limit)
        .all()
    )

    items = [
        AlumniAdminListItem(
            id=r.id,
            srn=r.srn,
            name=r.name,
            first_name=r.first_name,
            last_name=r.last_name,
            section=r.section,
            program=r.program,
            batch_year=r.batch_year,
            email=r.email,
            reva_email=r.reva_email,
            personal_email=r.personal_email,
            phone=r.phone,
            contact_no=r.contact_no,
            company=r.company,
            job_role=r.job_role,
            package_lpa=r.package_lpa,
            city=r.city,
            is_claimed=bool(r.is_claimed),
            open_to_mentor=bool(r.open_to_mentor),
            has_avatar=False,
        )
        for r in rows
    ]

    return AlumniAdminListPaginatedResponse(
        items=items,
        total=total,
        page=page,
        limit=effective_limit,
        size=effective_limit,
        total_pages=pages,
        pages=pages,
    )


@router.post("/delete-all")
@router.delete("/bulk-delete", include_in_schema=False)
def bulk_delete_all_alumni(
    request: Request,
    payload: BulkDeleteRequest = Body(...),
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    if payload.confirm_phrase.strip() != "DELETE ALL ALUMNI":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid confirmation phrase. Type 'DELETE ALL ALUMNI' exactly to confirm.",
        )

    try:
        db.query(AlumniAvatar).delete(synchronize_session=False)
        db.query(ReferralPost).delete(synchronize_session=False)
        db.query(EmploymentHistory).delete(synchronize_session=False)
        db.query(EducationHistory).delete(synchronize_session=False)
        deleted_count = db.query(AlumniProfile).delete(synchronize_session=False)
        record_audit_log(
            db,
            actor_id=f"admin:{admin.id}",
            actor_role="admin",
            action="BULK_DELETE_ALUMNI",
            target_entity="alumni_profiles",
            details={"deleted_count": int(deleted_count)},
            ip_address=get_client_ip(request),
            admin_id=admin.id,
        )
        db.commit()
        invalidate_alumni_caches()
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Bulk delete failed: {str(exc)}")

    return {"deleted_count": int(deleted_count)}


@router.get("/preview-github")
async def preview_github_for_admin(
    github: str = Query(..., min_length=1),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    return await fetch_github_profile(github)


@router.post("/fetch-linkedin-preview")
async def fetch_linkedin_preview_for_admin(
    payload: LinkedInSyncRequest,
    admin: AdministrativeUser = Depends(get_current_admin),
):
    return await fetch_and_parse_linkedin(
        payload.linkedin_url,
        payload.fallback_text or payload.profile_text_or_headline,
    )


@router.get("/{alumni_id}", response_model=AlumniAdminResponse)
def get_alumni_admin(alumni_id: int, db: Session = Depends(get_db), admin: AdministrativeUser = Depends(get_current_admin)):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")
    return profile


@router.post("/", response_model=AlumniAdminResponse, status_code=status.HTTP_201_CREATED)
async def create_alumni(
    request: Request,
    data: AlumniCreateUpdate,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    existing = db.query(AlumniProfile).filter(func.lower(AlumniProfile.email) == data.email.strip().lower()).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An alumni profile with this email already exists")

    normalized_srn = data.srn.strip().upper() if data.srn and data.srn.strip() else None
    if normalized_srn:
        existing_srn = db.query(AlumniProfile).filter(func.lower(AlumniProfile.srn) == normalized_srn.lower()).first()
        if existing_srn:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"SRN '{normalized_srn}' is already registered",
            )

    normalized_linkedin = None
    if data.linkedin_url and data.linkedin_url.strip():
        try:
            normalized_linkedin = normalize_linkedin_url(data.linkedin_url)
        except HTTPException:
            normalized_linkedin = data.linkedin_url.strip()

    mentor_flag = bool(data.open_to_mentor or data.is_mentor)
    full_name = data.name or f"{data.first_name} {data.last_name}".strip()

    profile = AlumniProfile(
        srn=normalized_srn,
        name=full_name,
        first_name=data.first_name,
        last_name=data.last_name,
        section=data.section,
        program=data.program,
        batch_year=data.batch_year,
        email=data.email,
        reva_email=data.reva_email,
        personal_email=data.personal_email,
        phone=data.phone or data.contact_no,
        contact_no=data.contact_no or data.phone,
        dob=data.dob,
        permanent_address=data.permanent_address,
        city=data.city or data.location,
        location=data.location or data.city,
        company=data.company,
        job_role=data.job_role,
        package_lpa=data.package_lpa,
        bio=data.bio,
        linkedin_url=normalized_linkedin,
        github_url=data.github_url.strip() if data.github_url else None,
        avatar_url=data.avatar_url,
        is_claimed=bool(data.is_claimed),
        is_mentor=mentor_flag,
        open_to_mentor=mentor_flag,
        mentorship_topics=data.mentorship_topics,
        show_package=bool(data.show_package),
        show_personal_email=bool(data.show_personal_email),
        show_city=True if data.show_city is None else bool(data.show_city),
        department_id=data.department_id,
        batch_id=data.batch_id
    )

    if data.github_url and data.github_url.strip():
        try:
            gh_data = await fetch_github_profile(data.github_url.strip())
            sync_github_to_profile(profile, gh_data, overwrite_existing=False)
        except HTTPException:
            pass

    try:
        db.add(profile)
        db.flush()
        record_audit_log(
            db,
            actor_id=f"admin:{admin.id}",
            actor_role="admin",
            action="CREATE_ALUMNI",
            target_entity="alumni_profiles",
            target_id=profile.id,
            details={"srn": profile.srn, "email": profile.email},
            ip_address=get_client_ip(request),
            admin_id=admin.id,
        )
        db.commit()
        db.refresh(profile)
        invalidate_alumni_caches()
    except Exception:
        db.rollback()
        raise
    return profile


@router.put("/{alumni_id}", response_model=AlumniAdminResponse)
async def update_alumni(
    request: Request,
    alumni_id: int,
    data: AlumniCreateUpdate,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    if data.email.strip().lower() != profile.email.lower():
        existing = db.query(AlumniProfile).filter(
            func.lower(AlumniProfile.email) == data.email.strip().lower(),
            AlumniProfile.id != alumni_id,
        ).first()
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered to another profile")

    if data.srn is not None:
        normalized_srn = data.srn.strip().upper() if data.srn.strip() else None
        if normalized_srn:
            existing_srn = db.query(AlumniProfile).filter(
                func.lower(AlumniProfile.srn) == normalized_srn.lower(),
                AlumniProfile.id != alumni_id,
            ).first()
            if existing_srn:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"SRN '{normalized_srn}' is already assigned to another alumni profile",
                )
        profile.srn = normalized_srn

    prev_github = (profile.github_url or "").strip()
    profile.first_name = data.first_name
    profile.last_name = data.last_name
    profile.name = data.name or f"{data.first_name} {data.last_name}".strip()
    profile.email = data.email
    if data.section is not None:
        profile.section = data.section
    if data.program is not None:
        profile.program = data.program
    if data.batch_year is not None:
        profile.batch_year = data.batch_year
    if data.reva_email is not None:
        profile.reva_email = data.reva_email
    if data.personal_email is not None:
        profile.personal_email = data.personal_email
    if data.contact_no is not None or data.phone is not None:
        val = data.contact_no if data.contact_no is not None else data.phone
        profile.contact_no = val
        profile.phone = val
    if data.dob is not None:
        profile.dob = data.dob
    if data.permanent_address is not None:
        profile.permanent_address = data.permanent_address
    if data.city is not None or data.location is not None:
        loc_val = data.city if data.city is not None else data.location
        profile.city = loc_val
        profile.location = loc_val
    if data.company is not None:
        profile.company = data.company
    if data.job_role is not None:
        profile.job_role = data.job_role
    if data.package_lpa is not None:
        profile.package_lpa = data.package_lpa
    profile.bio = data.bio
    profile.linkedin_url = data.linkedin_url
    if data.github_url is not None:
        profile.github_url = data.github_url.strip() or None
    if data.avatar_url is not None:
        profile.avatar_url = data.avatar_url
    if data.is_claimed is not None:
        profile.is_claimed = data.is_claimed
    if data.open_to_mentor is not None or data.is_mentor is not None:
        m = bool(data.open_to_mentor if data.open_to_mentor is not None else data.is_mentor)
        profile.open_to_mentor = m
        profile.is_mentor = m
    if data.mentorship_topics is not None:
        profile.mentorship_topics = data.mentorship_topics
    if data.show_package is not None:
        profile.show_package = data.show_package
    if data.show_personal_email is not None:
        profile.show_personal_email = data.show_personal_email
    if data.show_city is not None:
        profile.show_city = data.show_city
    profile.department_id = data.department_id
    profile.batch_id = data.batch_id

    if profile.github_url and (profile.github_url != prev_github or profile.github_last_synced_at is None):
        try:
            gh_data = await fetch_github_profile(profile.github_url)
            sync_github_to_profile(profile, gh_data, overwrite_existing=False)
        except HTTPException:
            pass

    try:
        db.flush()
        record_audit_log(
            db,
            actor_id=f"admin:{admin.id}",
            actor_role="admin",
            action="UPDATE_ALUMNI_ADMIN",
            target_entity="alumni_profiles",
            target_id=profile.id,
            details={"srn": profile.srn, "is_claimed": bool(profile.is_claimed)},
            ip_address=get_client_ip(request),
            admin_id=admin.id,
        )
        db.commit()
        db.refresh(profile)
        invalidate_alumni_caches()
    except Exception:
        db.rollback()
        raise
    return profile

import base64
import io
import math
import os
import re
from fastapi import APIRouter, Depends, Query, HTTPException, Request, Response, status, UploadFile, File
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, func, desc
from typing import Optional, Dict, Any

from app.core.cache import app_cache, invalidate_alumni_caches
from app.database import get_db
from app.models import AlumniProfile, AlumniAvatar, Department, GraduationBatch, EmploymentHistory, AdministrativeUser
from app.services.audit import record_audit_log, get_client_ip
from app.schemas.alumni import (
    AlumniPaginatedResponse,
    AlumniPublicOut,
    AlumniAuthenticatedOut,
    AlumniPrivateSelfOut,
    AlumniProfileUpdate,
    GitHubSyncRequest,
    LinkedInSyncRequest,
)
from app.services.profile_enrichment import (
    fetch_github_profile,
    sync_github_to_profile,
    fetch_and_parse_linkedin,
    sync_linkedin_to_profile,
)
from app.api.deps import (
    get_current_admin,
    verify_alumni_or_admin,
    get_optional_current_user,
)

router = APIRouter()


@router.get("/", response_model=AlumniPaginatedResponse)
@router.get("", response_model=AlumniPaginatedResponse, include_in_schema=False)
def list_alumni(
    page: int = Query(1, ge=1),
    cursor: Optional[int] = Query(None, ge=1),
    size: Optional[int] = Query(None, ge=1, le=100),
    limit: Optional[int] = Query(None, ge=1, le=100),
    q: Optional[str] = None,
    search: Optional[str] = None,
    year: Optional[int] = None,
    department: Optional[str] = None,
    program: Optional[str] = None,
    section: Optional[str] = None,
    company: Optional[str] = None,
    designation: Optional[str] = None,
    location: Optional[str] = None,
    is_mentor: Optional[bool] = None,
    open_to_mentor: Optional[bool] = None,
    topic: Optional[str] = None,
    is_claimed: Optional[bool] = None,
    min_package: Optional[float] = Query(None, ge=0),
    sort: Optional[str] = None,
    response: Response = None,
    db: Session = Depends(get_db),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
):
    effective_size = limit if limit is not None else (size if size is not None else 20)
    cursor_val = cursor if isinstance(cursor, int) else None
    search_term = (search or q or "").strip()
    mentor_filter = open_to_mentor if open_to_mentor is not None else is_mentor
    sort_mode = (sort or "").strip().lower()

    cache_key = None
    if current_user is None:
        cache_key = (
            page,
            cursor_val,
            effective_size,
            search_term.lower(),
            year,
            (department or "").strip().lower(),
            (program or "").strip().lower(),
            (section or "").strip().lower(),
            (company or "").strip().lower(),
            (designation or "").strip().lower(),
            (location or "").strip().lower(),
            mentor_filter,
            (topic or "").strip().lower(),
            is_claimed,
            float(min_package) if isinstance(min_package, (int, float)) else None,
            sort_mode,
        )
        cached = app_cache.get("directory", cache_key)
        if cached is not None:
            if response is not None:
                response.headers["X-Cache"] = "HIT"
            return cached

    query = db.query(AlumniProfile).options(
        joinedload(AlumniProfile.department),
        joinedload(AlumniProfile.batch),
        joinedload(AlumniProfile.employment_history),
        joinedload(AlumniProfile.education_history),
    )

    dialect = db.bind.dialect.name if db.bind else "sqlite"
    use_fts = dialect == "postgresql" and len(search_term) >= 3
    fts_rank_expr = None

    if search_term:
        pattern = f"%{search_term}%"
        if use_fts:
            ts_query = func.plainto_tsquery("simple", search_term)
            fts_rank_expr = func.ts_rank(AlumniProfile.search_vector, ts_query)
            query = query.filter(
                or_(
                    AlumniProfile.search_vector.op("@@")(ts_query),
                    AlumniProfile.srn.ilike(pattern),
                    AlumniProfile.name.ilike(pattern),
                )
            )
        else:
            query = query.filter(
                or_(
                    AlumniProfile.name.ilike(pattern),
                    AlumniProfile.first_name.ilike(pattern),
                    AlumniProfile.last_name.ilike(pattern),
                    AlumniProfile.srn.ilike(pattern),
                    AlumniProfile.company.ilike(pattern),
                    AlumniProfile.job_role.ilike(pattern),
                )
            )

    if program:
        prog_clean = program.strip()
        prog_compact = re.sub(r"[^A-Z0-9]", "", prog_clean.upper())
        if prog_compact == "AIDS":
            query = query.outerjoin(AlumniProfile.department).filter(
                or_(
                    AlumniProfile.program.ilike("%AI&DS%"),
                    AlumniProfile.program.ilike("%AIDS%"),
                    Department.name.ilike("%AI&DS%"),
                    Department.code.ilike("%AIDS%"),
                )
            )
        else:
            prog_pattern = f"%{prog_clean}%"
            query = query.outerjoin(AlumniProfile.department).filter(
                or_(
                    AlumniProfile.program.ilike(prog_pattern),
                    Department.name.ilike(prog_pattern),
                    Department.code.ilike(prog_pattern),
                )
            )
    elif department:
        dept_pattern = f"%{department.strip()}%"
        query = query.join(AlumniProfile.department).filter(
            or_(
                Department.name.ilike(dept_pattern),
                Department.code.ilike(dept_pattern),
            )
        )

    if section:
        query = query.filter(func.upper(AlumniProfile.section) == section.strip().upper())

    if location:
        loc_pattern = f"%{location.strip()}%"
        query = query.filter(
            or_(
                AlumniProfile.city.ilike(loc_pattern),
                AlumniProfile.location.ilike(loc_pattern),
            )
        )

    if year:
        query = query.outerjoin(AlumniProfile.batch).filter(
            or_(
                AlumniProfile.batch_year == year,
                GraduationBatch.year == year,
            )
        )

    if mentor_filter is not None:
        if mentor_filter:
            query = query.filter(
                or_(
                    AlumniProfile.open_to_mentor == True,
                    AlumniProfile.is_mentor == True,
                )
            )
        else:
            query = query.filter(
                AlumniProfile.open_to_mentor == False,
                AlumniProfile.is_mentor == False,
            )

    if is_claimed is not None:
        query = query.filter(AlumniProfile.is_claimed == is_claimed)

    if company:
        comp_pattern = f"%{company.strip()}%"
        query = query.filter(
            or_(
                AlumniProfile.company.ilike(comp_pattern),
                AlumniProfile.employment_history.any(
                    EmploymentHistory.company.ilike(comp_pattern)
                ),
            )
        )

    if designation:
        desig_pattern = f"%{designation.strip()}%"
        query = query.filter(
            or_(
                AlumniProfile.job_role.ilike(desig_pattern),
                AlumniProfile.employment_history.any(
                    EmploymentHistory.title.ilike(desig_pattern)
                ),
            )
        )

    if isinstance(min_package, (int, float)):
        query = query.filter(
            AlumniProfile.package_lpa.isnot(None),
            AlumniProfile.package_lpa >= float(min_package),
        )

    if sort_mode == "package_desc":
        order_clauses = [AlumniProfile.package_lpa.desc().nulls_last(), AlumniProfile.id.desc()]
    elif fts_rank_expr is not None:
        order_clauses = [fts_rank_expr.desc(), AlumniProfile.id.desc()]
    else:
        order_clauses = [AlumniProfile.id.desc()]

    # Topic filtering on JSON array (handled cross-dialect cleanly for SQLite & PostgreSQL)
    if topic and topic.strip():
        target_topic = topic.strip().lower()
        all_candidates = query.order_by(*order_clauses).all()
        filtered = [
            a for a in all_candidates
            if a.mentorship_topics and any(target_topic in str(t).lower() for t in a.mentorship_topics)
        ]
        if cursor_val is not None:
            filtered = [a for a in filtered if a.id < cursor_val]
        total = len(filtered)
        pages = math.ceil(total / effective_size) if total > 0 else 0
        offset = 0 if cursor_val is not None else (page - 1) * effective_size
        items = filtered[offset:offset + effective_size]
    else:
        if cursor_val is not None and sort_mode != "package_desc" and fts_rank_expr is None:
            query = query.filter(AlumniProfile.id < cursor_val)
            total = query.count()
            pages = math.ceil(total / effective_size) if total > 0 else 0
            items = query.order_by(*order_clauses).limit(effective_size).all()
        else:
            total = query.count()
            pages = math.ceil(total / effective_size) if total > 0 else 0
            offset = (page - 1) * effective_size
            items = query.order_by(*order_clauses).offset(offset).limit(effective_size).all()

    schema_cls = AlumniAuthenticatedOut if current_user is not None else AlumniPublicOut
    serialized_items = [schema_cls.model_validate(item) for item in items]
    next_cursor = (
        serialized_items[-1].id
        if serialized_items and len(serialized_items) == effective_size and total > len(serialized_items)
        else None
    )

    payload = AlumniPaginatedResponse(
        items=serialized_items,
        total=total,
        page=page,
        limit=effective_size,
        size=effective_size,
        total_pages=pages,
        pages=pages,
        next_cursor=next_cursor,
    )
    if cache_key is not None:
        app_cache.set("directory", cache_key, payload)
        if response is not None:
            response.headers["X-Cache"] = "MISS"
    elif response is not None:
        response.headers["X-Cache"] = "BYPASS"
    return payload


@router.get("/{alumni_id}")
def get_alumni_profile(
    alumni_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_current_user),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    if current_user is not None:
        if current_user["role"] == "admin" or (
            current_user["role"] == "alumni" and current_user.get("alumni_id") == alumni_id
        ):
            return AlumniPrivateSelfOut.model_validate(profile)
        return AlumniAuthenticatedOut.model_validate(profile)

    return AlumniPublicOut.model_validate(profile)


@router.delete("/{alumni_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alumni_profile(
    request: Request,
    alumni_id: int,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    try:
        srn_snap = profile.srn
        db.delete(profile)
        record_audit_log(
            db,
            actor_id=f"admin:{admin.id}",
            actor_role="admin",
            action="DELETE_ALUMNI",
            target_entity="alumni_profiles",
            target_id=alumni_id,
            details={"srn": srn_snap},
            ip_address=get_client_ip(request),
            admin_id=admin.id,
        )
        db.commit()
        invalidate_alumni_caches()
    except Exception:
        db.rollback()
        raise
    return None


def _apply_profile_updates(profile: AlumniProfile, data: AlumniProfileUpdate, db: Session) -> None:
    if data.name is not None:
        profile.name = data.name.strip()
        parts = profile.name.split()
        if parts:
            profile.first_name = parts[0][:50]
            profile.last_name = " ".join(parts[1:])[:50]
    if data.first_name is not None:
        profile.first_name = data.first_name
    if data.last_name is not None:
        profile.last_name = data.last_name
    if data.first_name is not None or data.last_name is not None:
        profile.name = f"{profile.first_name} {profile.last_name}".strip()

    if data.contact_no is not None:
        profile.contact_no = data.contact_no
        profile.phone = data.contact_no
    elif data.phone is not None:
        profile.phone = data.phone
        profile.contact_no = data.phone

    if data.city is not None:
        profile.city = data.city
        profile.location = data.city
    elif data.location is not None:
        profile.location = data.location
        profile.city = data.location

    if data.bio is not None:
        profile.bio = data.bio
    if "personal_email" in data.model_fields_set:
        profile.personal_email = data.personal_email.strip().lower() if data.personal_email else None
    if "linkedin_url" in data.model_fields_set:
        profile.linkedin_url = data.linkedin_url.strip() if data.linkedin_url else None
    if "github_url" in data.model_fields_set:
        profile.github_url = data.github_url.strip() if data.github_url else None
    if data.avatar_url is not None:
        profile.avatar_url = data.avatar_url
    if "package_lpa" in data.model_fields_set and data.package_lpa is not None:
        profile.package_lpa = data.package_lpa

    if data.open_to_mentor is not None:
        profile.open_to_mentor = data.open_to_mentor
        profile.is_mentor = data.open_to_mentor
    elif data.is_mentor is not None:
        profile.is_mentor = data.is_mentor
        profile.open_to_mentor = data.is_mentor

    if data.mentorship_topics is not None:
        profile.mentorship_topics = [t.strip() for t in data.mentorship_topics if str(t).strip()]

    if data.show_package is not None:
        profile.show_package = data.show_package
    if data.show_personal_email is not None:
        profile.show_personal_email = data.show_personal_email
    if data.show_city is not None:
        profile.show_city = data.show_city

    if data.company is not None:
        profile.company = data.company.strip() or None

    resolved_role = data.job_role if data.job_role is not None else data.title
    if resolved_role is not None:
        profile.job_role = resolved_role.strip() or None

    if data.company or resolved_role:
        curr_emp = db.query(EmploymentHistory).filter(
            EmploymentHistory.alumni_id == profile.id,
            EmploymentHistory.is_current == True,
        ).first()

        if curr_emp:
            if data.company:
                curr_emp.company = data.company
            if resolved_role:
                curr_emp.title = resolved_role
        else:
            db.add(
                EmploymentHistory(
                    alumni_id=profile.id,
                    company=data.company or profile.company or "Current Organization",
                    title=resolved_role or profile.job_role or "Professional",
                    is_current=True,
                )
            )


@router.put("/{alumni_id}/profile", response_model=AlumniPrivateSelfOut)
@router.put("/{alumni_id}", response_model=AlumniPrivateSelfOut, include_in_schema=False)
def update_alumni_profile(
    request: Request,
    alumni_id: int,
    data: AlumniProfileUpdate,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(verify_alumni_or_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    try:
        _apply_profile_updates(profile, data, db)
        actor_role = str(auth_user.get("role", "alumni"))
        actor_id = f"{actor_role}:{auth_user.get('admin_id') or auth_user.get('alumni_id') or alumni_id}"
        record_audit_log(
            db,
            actor_id=actor_id,
            actor_role=actor_role,
            action="UPDATE_SELF_PROFILE",
            target_entity="alumni_profiles",
            target_id=alumni_id,
            details={"srn": profile.srn},
            ip_address=get_client_ip(request),
            admin_id=auth_user.get("admin_id") if actor_role == "admin" else None,
        )
        db.commit()
        db.refresh(profile)
        invalidate_alumni_caches()
    except Exception:
        db.rollback()
        raise
    return AlumniPrivateSelfOut.model_validate(profile)


ALLOWED_AVATAR_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_AVATAR_BYTES = 3 * 1024 * 1024


def _delete_local_avatar_if_exists(avatar_url: Optional[str]) -> None:
    if not avatar_url or not avatar_url.startswith("/uploads/avatars/"):
        return
    filename = os.path.basename(avatar_url)
    target_path = os.path.join("uploads", "avatars", filename)
    if os.path.isfile(target_path):
        try:
            os.remove(target_path)
        except OSError:
            pass


@router.post("/{alumni_id}/avatar", response_model=AlumniPrivateSelfOut)
async def upload_alumni_avatar(
    alumni_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    auth_user: dict = Depends(verify_alumni_or_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image is empty.")
    if len(contents) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Profile photo exceeds 3 MB maximum limit.",
        )

    # Reject disguised non-image binaries, SVGs, HTML/XSS payloads even if renamed .jpg/.png
    try:
        with Image.open(io.BytesIO(contents)) as probe_img:
            probe_img.verify()
    except (UnidentifiedImageError, Exception):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file. Upload a valid JPG, PNG, or WebP photo.",
        )

    try:
        with Image.open(io.BytesIO(contents)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
                rgba = img.convert("RGBA")
                background = Image.new("RGB", rgba.size, (255, 255, 255))
                background.paste(rgba, mask=rgba.split()[3])
                rgb_img = background
            elif img.mode != "RGB":
                rgb_img = img.convert("RGB")
            else:
                rgb_img = img.copy()

            rgb_img.thumbnail((256, 256), Image.Resampling.LANCZOS)
            out_buf = io.BytesIO()
            rgb_img.save(out_buf, format="WEBP", quality=82, method=6)
            webp_bytes = out_buf.getvalue()
    except (UnidentifiedImageError, Exception):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not process uploaded image file.",
        )

    b64_encoded = base64.b64encode(webp_bytes).decode("ascii")
    data_uri = f"data:image/webp;base64,{b64_encoded}"

    existing_avatar = db.query(AlumniAvatar).filter(AlumniAvatar.alumni_id == alumni_id).first()
    if existing_avatar:
        existing_avatar.mime_type = "image/webp"
        existing_avatar.base64_data = data_uri
        existing_avatar.file_size_bytes = len(webp_bytes)
    else:
        db.add(
            AlumniAvatar(
                alumni_id=alumni_id,
                mime_type="image/webp",
                base64_data=data_uri,
                file_size_bytes=len(webp_bytes),
            )
        )

    _delete_local_avatar_if_exists(profile.avatar_url)
    profile.avatar_url = data_uri
    profile.github_avatar_url = None
    db.commit()
    db.refresh(profile)
    invalidate_alumni_caches()
    return AlumniPrivateSelfOut.model_validate(profile)


@router.delete("/{alumni_id}/avatar", response_model=AlumniPrivateSelfOut)
def delete_alumni_avatar(
    alumni_id: int,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(verify_alumni_or_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    db.query(AlumniAvatar).filter(AlumniAvatar.alumni_id == alumni_id).delete(synchronize_session=False)
    _delete_local_avatar_if_exists(profile.avatar_url)
    profile.avatar_url = None
    profile.github_avatar_url = None
    db.commit()
    db.refresh(profile)
    invalidate_alumni_caches()
    return AlumniPrivateSelfOut.model_validate(profile)


@router.post("/{alumni_id}/sync-github", response_model=AlumniPrivateSelfOut)
async def sync_alumni_github_profile(
    alumni_id: int,
    payload: GitHubSyncRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(verify_alumni_or_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    github_data = await fetch_github_profile(payload.github_url_or_username)
    sync_github_to_profile(profile, github_data, overwrite_existing=payload.overwrite_existing)
    db.commit()
    db.refresh(profile)
    invalidate_alumni_caches()
    return AlumniPrivateSelfOut.model_validate(profile)


@router.post("/{alumni_id}/sync-linkedin", response_model=AlumniPrivateSelfOut)
async def sync_alumni_linkedin_profile(
    alumni_id: int,
    payload: LinkedInSyncRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(verify_alumni_or_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    linkedin_data = await fetch_and_parse_linkedin(
        payload.linkedin_url,
        payload.fallback_text or payload.profile_text_or_headline,
    )
    sync_linkedin_to_profile(profile, linkedin_data, overwrite_existing=payload.overwrite_existing)
    db.commit()
    db.refresh(profile)
    invalidate_alumni_caches()
    return AlumniPrivateSelfOut.model_validate(profile)


@router.post("/{alumni_id}/fetch-linkedin")
async def fetch_alumni_linkedin_profile(
    alumni_id: int,
    payload: LinkedInSyncRequest,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(verify_alumni_or_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    linkedin_data = await fetch_and_parse_linkedin(
        payload.linkedin_url,
        payload.fallback_text or payload.profile_text_or_headline,
    )

    if linkedin_data.get("status") == "authwall_blocked":
        profile.linkedin_url = linkedin_data.get("linkedin_url") or profile.linkedin_url
        db.commit()
        return {
            "status": "authwall_blocked",
            "message": linkedin_data.get("message"),
            "linkedin_url": linkedin_data.get("linkedin_url"),
            "extracted_gmail": None,
        }

    sync_linkedin_to_profile(profile, linkedin_data, overwrite_existing=payload.overwrite_existing)
    db.commit()
    db.refresh(profile)
    invalidate_alumni_caches()
    return {
        "status": "ok",
        "message": linkedin_data.get("message") or "LinkedIn data extracted successfully.",
        "linkedin_url": profile.linkedin_url,
        "job_role": linkedin_data.get("job_role") or profile.job_role,
        "company": linkedin_data.get("company") or profile.company,
        "city": linkedin_data.get("city") or profile.city,
        "bio": linkedin_data.get("bio") or profile.bio,
        "personal_email": linkedin_data.get("extracted_gmail") or profile.personal_email,
        "extracted_gmail": linkedin_data.get("extracted_gmail"),
        "profile": AlumniPrivateSelfOut.model_validate(profile).model_dump(),
    }


@router.post("/{alumni_id}/claim", response_model=AlumniPrivateSelfOut)
def claim_alumni_profile(
    alumni_id: int,
    data: Optional[AlumniProfileUpdate] = None,
    db: Session = Depends(get_db),
    auth_user: dict = Depends(verify_alumni_or_admin),
):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    profile.is_claimed = True
    if data:
        _apply_profile_updates(profile, data, db)

    db.commit()
    db.refresh(profile)
    invalidate_alumni_caches()
    return AlumniPrivateSelfOut.model_validate(profile)

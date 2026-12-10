import math
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import Optional

from app.database import get_db
from app.models import AlumniProfile, AdministrativeUser
from app.schemas.admin_alumni import AlumniAdminPaginatedResponse, AlumniAdminResponse, AlumniCreateUpdate
from app.api.deps import get_current_admin

router = APIRouter()


@router.get("/", response_model=AlumniAdminPaginatedResponse)
def list_alumni_admin(
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    q: Optional[str] = None,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin)
):
    query = db.query(AlumniProfile)

    if q:
        search = f"%{q}%"
        query = query.filter(
            or_(
                AlumniProfile.name.ilike(search),
                AlumniProfile.first_name.ilike(search),
                AlumniProfile.last_name.ilike(search),
                AlumniProfile.srn.ilike(search),
                AlumniProfile.email.ilike(search),
                AlumniProfile.company.ilike(search),
            )
        )

    query = query.order_by(AlumniProfile.id.desc())

    total = query.count()
    pages = math.ceil(total / size) if total > 0 else 0

    offset = (page - 1) * size
    items = query.offset(offset).limit(size).all()

    return AlumniAdminPaginatedResponse(
        items=items,
        total=total,
        page=page,
        size=size,
        pages=pages
    )


@router.get("/{alumni_id}", response_model=AlumniAdminResponse)
def get_alumni_admin(alumni_id: int, db: Session = Depends(get_db), admin: AdministrativeUser = Depends(get_current_admin)):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")
    return profile


@router.post("/", response_model=AlumniAdminResponse, status_code=status.HTTP_201_CREATED)
def create_alumni(data: AlumniCreateUpdate, db: Session = Depends(get_db), admin: AdministrativeUser = Depends(get_current_admin)):
    existing = db.query(AlumniProfile).filter(AlumniProfile.email == data.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    if data.srn:
        existing_srn = db.query(AlumniProfile).filter(AlumniProfile.srn == data.srn.strip().upper()).first()
        if existing_srn:
            raise HTTPException(status_code=400, detail="SRN already registered")

    mentor_flag = bool(data.open_to_mentor or data.is_mentor)
    full_name = data.name or f"{data.first_name} {data.last_name}".strip()

    profile = AlumniProfile(
        srn=data.srn.strip().upper() if data.srn else None,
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
        linkedin_url=data.linkedin_url,
        github_url=data.github_url,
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
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.put("/{alumni_id}", response_model=AlumniAdminResponse)
def update_alumni(alumni_id: int, data: AlumniCreateUpdate, db: Session = Depends(get_db), admin: AdministrativeUser = Depends(get_current_admin)):
    profile = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Alumni profile not found")

    if data.email != profile.email:
        existing = db.query(AlumniProfile).filter(AlumniProfile.email == data.email).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")

    profile.first_name = data.first_name
    profile.last_name = data.last_name
    profile.name = data.name or f"{data.first_name} {data.last_name}".strip()
    profile.email = data.email
    if data.srn is not None:
        profile.srn = data.srn.strip().upper() or None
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
        profile.github_url = data.github_url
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

    db.commit()
    db.refresh(profile)
    return profile

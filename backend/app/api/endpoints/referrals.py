import math
from fastapi import APIRouter, BackgroundTasks, Depends, Query, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_
from typing import Optional, Dict, Any

from app.database import get_db
from app.models import ReferralPost, AlumniProfile
from app.schemas.referral import (
    ReferralPostCreate,
    ReferralPostUpdate,
    ReferralPostOut,
    ReferralPaginatedResponse,
)
from app.api.deps import get_current_alumni, get_current_user
from app.services.audit import record_audit_log, get_client_ip
from app.services.webhooks import dispatch_signed_webhook
from app.api.endpoints.notifications import broadcast_notification

router = APIRouter()


def _serialize_referral(post: ReferralPost) -> ReferralPostOut:
    alumni = post.alumni
    return ReferralPostOut(
        id=post.id,
        alumni_id=post.alumni_id,
        company=post.company,
        role_title=post.role_title,
        job_type=post.job_type,
        apply_link_or_email=post.apply_link_or_email,
        description=post.description,
        created_at=post.created_at,
        is_active=post.is_active,
        alumni_name=(alumni.name or f"{alumni.first_name} {alumni.last_name}".strip()) if alumni else None,
        alumni_srn=alumni.srn if alumni else None,
        alumni_program=alumni.program if alumni else None,
        alumni_batch_year=alumni.batch_year if alumni else None,
        alumni_linkedin_url=alumni.linkedin_url if alumni else None,
    )


@router.get("/", response_model=ReferralPaginatedResponse)
@router.get("", response_model=ReferralPaginatedResponse, include_in_schema=False)
def list_referrals(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    company: Optional[str] = None,
    job_type: Optional[str] = None,
    search: Optional[str] = None,
    active_only: bool = True,
    db: Session = Depends(get_db),
):
    query = db.query(ReferralPost).options(joinedload(ReferralPost.alumni))

    if active_only:
        query = query.filter(ReferralPost.is_active == True)
    if company and company.strip():
        query = query.filter(ReferralPost.company.ilike(f"%{company.strip()}%"))
    if job_type and job_type.strip():
        query = query.filter(ReferralPost.job_type.ilike(f"%{job_type.strip()}%"))
    if search and search.strip():
        pat = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ReferralPost.company.ilike(pat),
                ReferralPost.role_title.ilike(pat),
                ReferralPost.description.ilike(pat),
            )
        )

    query = query.order_by(ReferralPost.created_at.desc(), ReferralPost.id.desc())
    total = query.count()
    pages = math.ceil(total / limit) if total > 0 else 0
    offset = (page - 1) * limit
    items = query.offset(offset).limit(limit).all()

    return ReferralPaginatedResponse(
        items=[_serialize_referral(item) for item in items],
        total=total,
        page=page,
        size=limit,
        pages=pages,
    )


@router.post("/", response_model=ReferralPostOut, status_code=status.HTTP_201_CREATED)
@router.post("", response_model=ReferralPostOut, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_referral(
    request: Request,
    payload: ReferralPostCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    alumnus: AlumniProfile = Depends(get_current_alumni),
):
    try:
        post = ReferralPost(
            alumni_id=alumnus.id,
            company=payload.company.strip(),
            role_title=payload.role_title.strip(),
            job_type=payload.job_type.strip(),
            apply_link_or_email=payload.apply_link_or_email.strip(),
            description=payload.description.strip(),
            is_active=True,
        )
        db.add(post)
        db.flush()
        record_audit_log(
            db,
            actor_id=f"alumni:{alumnus.id}",
            actor_role="alumni",
            action="CREATE_REFERRAL",
            target_entity="referral_posts",
            target_id=post.id,
            details={"company": post.company, "role_title": post.role_title},
            ip_address=get_client_ip(request),
        )
        db.commit()
        db.refresh(post)
    except Exception:
        db.rollback()
        raise

    alumni_name = alumnus.name or f"{alumnus.first_name} {alumnus.last_name}".strip()
    background_tasks.add_task(
        dispatch_signed_webhook,
        "referral.created",
        {
            "referral_id": post.id,
            "company": post.company,
            "role_title": post.role_title,
            "posted_by": alumni_name,
        },
    )
    background_tasks.add_task(
        broadcast_notification,
        event_type="referral.created",
        title=f"New Job Referral: {post.company}",
        message=f"{post.role_title} ({post.job_type}) posted by {alumni_name}.",
        metadata={"referral_id": post.id, "company": post.company},
    )
    return _serialize_referral(post)


@router.patch("/{referral_id}", response_model=ReferralPostOut)
def update_referral(
    referral_id: int,
    payload: ReferralPostUpdate,
    db: Session = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    post = db.query(ReferralPost).filter(ReferralPost.id == referral_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Referral post not found")

    if current_user["role"] != "admin" and current_user.get("alumni_id") != post.alumni_id:
        raise HTTPException(status_code=403, detail="Not authorized to modify this referral post")

    if payload.company is not None:
        post.company = payload.company.strip()
    if payload.role_title is not None:
        post.role_title = payload.role_title.strip()
    if payload.job_type is not None:
        post.job_type = payload.job_type.strip()
    if payload.apply_link_or_email is not None:
        post.apply_link_or_email = payload.apply_link_or_email.strip()
    if payload.description is not None:
        post.description = payload.description.strip()
    if payload.is_active is not None:
        post.is_active = payload.is_active

    db.commit()
    db.refresh(post)
    return _serialize_referral(post)


@router.delete("/{referral_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_referral(
    referral_id: int,
    db: Session = Depends(get_db),
    current_user: Dict[str, Any] = Depends(get_current_user),
):
    post = db.query(ReferralPost).filter(ReferralPost.id == referral_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Referral post not found")

    if current_user["role"] != "admin" and current_user.get("alumni_id") != post.alumni_id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this referral post")

    db.delete(post)
    db.commit()
    return None

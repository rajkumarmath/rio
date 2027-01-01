import html as html_lib
from typing import List, Optional
import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.cache import app_cache, invalidate_cms_caches
from app.core.config import settings
from app.core.rate_limit import limiter
from app.database import get_db
from app.models import (
    AdministrativeUser,
    SiteSectionContent,
    AlumniConversation,
    CampusEvent,
    HelpdeskInquiry,
)
from app.schemas.cms import (
    PortalDataResponse,
    SiteSectionOut,
    SiteSectionUpdate,
    AlumniConversationCreate,
    AlumniConversationUpdate,
    AlumniConversationOut,
    CampusEventCreate,
    CampusEventUpdate,
    CampusEventOut,
    HelpdeskInquiryCreate,
    HelpdeskInquiryUpdate,
    HelpdeskInquiryOut,
    HelpdeskInquiryAdminListOut,
)
from app.api.deps import get_current_admin
from app.api.endpoints.notifications import broadcast_notification
from app.services.cms_seed import ensure_cms_seeded

router = APIRouter()
admin_router = APIRouter()
inquiries_admin_router = APIRouter()


@router.get("/portal-data", response_model=PortalDataResponse)
def get_portal_data(
    response: Response = None,
    db: Session = Depends(get_db),
):
    cached = app_cache.get("cms", "portal_data")
    if cached is not None:
        if response is not None:
            response.headers["X-Cache"] = "HIT"
        return cached

    ensure_cms_seeded(db)
    sections_list = db.query(SiteSectionContent).all()
    sections = {sec.section_key: SiteSectionOut.model_validate(sec) for sec in sections_list}

    events = (
        db.query(CampusEvent)
        .filter(CampusEvent.is_published == True)
        .order_by(CampusEvent.event_date.desc(), CampusEvent.id.desc())
        .all()
    )
    conversations = (
        db.query(AlumniConversation)
        .filter(AlumniConversation.is_featured == True)
        .order_by(AlumniConversation.display_order.asc(), AlumniConversation.id.asc())
        .all()
    )

    payload = PortalDataResponse(
        sections=sections,
        events=[CampusEventOut.model_validate(e) for e in events],
        conversations=[AlumniConversationOut.model_validate(c) for c in conversations],
    )
    app_cache.set("cms", "portal_data", payload)
    if response is not None:
        response.headers["X-Cache"] = "MISS"
    return payload


# --- Admin-Protected CMS Management Endpoints ---

@admin_router.get("/portal-data", response_model=PortalDataResponse)
def get_admin_portal_data(
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    ensure_cms_seeded(db)
    sections_list = db.query(SiteSectionContent).all()
    sections = {sec.section_key: SiteSectionOut.model_validate(sec) for sec in sections_list}

    events = (
        db.query(CampusEvent)
        .order_by(CampusEvent.event_date.desc(), CampusEvent.id.desc())
        .all()
    )
    conversations = (
        db.query(AlumniConversation)
        .order_by(AlumniConversation.display_order.asc(), AlumniConversation.id.asc())
        .all()
    )

    return PortalDataResponse(
        sections=sections,
        events=[CampusEventOut.model_validate(e) for e in events],
        conversations=[AlumniConversationOut.model_validate(c) for c in conversations],
    )


@admin_router.put("/sections/{section_key}", response_model=SiteSectionOut)
def upsert_site_section(
    section_key: str,
    payload: SiteSectionUpdate,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    ensure_cms_seeded(db)
    sec = db.query(SiteSectionContent).filter(SiteSectionContent.section_key == section_key).first()
    if sec:
        sec.title = payload.title
        sec.content_json = payload.content_json
    else:
        sec = SiteSectionContent(
            section_key=section_key,
            title=payload.title,
            content_json=payload.content_json,
        )
        db.add(sec)

    db.commit()
    db.refresh(sec)
    invalidate_cms_caches()
    return SiteSectionOut.model_validate(sec)


@admin_router.get("/events", response_model=List[CampusEventOut])
def list_events_admin(
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    ensure_cms_seeded(db)
    return db.query(CampusEvent).order_by(CampusEvent.event_date.desc(), CampusEvent.id.desc()).all()


@admin_router.post("/events", response_model=CampusEventOut, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: CampusEventCreate,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    ev = CampusEvent(
        title=payload.title.strip(),
        event_date=payload.event_date,
        category=payload.category.strip(),
        summary=payload.summary.strip(),
        report_url=payload.report_url.strip() if payload.report_url else None,
        is_published=payload.is_published,
    )
    db.add(ev)
    db.commit()
    db.refresh(ev)
    invalidate_cms_caches()
    return CampusEventOut.model_validate(ev)


@admin_router.put("/events/{event_id}", response_model=CampusEventOut)
def update_event(
    event_id: int,
    payload: CampusEventUpdate,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    ev = db.query(CampusEvent).filter(CampusEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Campus event not found")
    if payload.title is not None:
        ev.title = payload.title.strip()
    if payload.event_date is not None:
        ev.event_date = payload.event_date
    if payload.category is not None:
        ev.category = payload.category.strip()
    if payload.summary is not None:
        ev.summary = payload.summary.strip()
    if payload.report_url is not None:
        ev.report_url = payload.report_url.strip() or None
    if payload.is_published is not None:
        ev.is_published = payload.is_published

    db.commit()
    db.refresh(ev)
    invalidate_cms_caches()
    return CampusEventOut.model_validate(ev)


@admin_router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    ev = db.query(CampusEvent).filter(CampusEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Campus event not found")
    db.delete(ev)
    db.commit()
    invalidate_cms_caches()
    return None


@admin_router.get("/conversations", response_model=List[AlumniConversationOut])
def list_conversations_admin(
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    ensure_cms_seeded(db)
    return db.query(AlumniConversation).order_by(AlumniConversation.display_order.asc(), AlumniConversation.id.asc()).all()


@admin_router.post("/conversations", response_model=AlumniConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: AlumniConversationCreate,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    conv = AlumniConversation(
        author_name=payload.author_name.strip(),
        batch_and_degree=payload.batch_and_degree.strip(),
        quote=payload.quote.strip(),
        is_featured=payload.is_featured,
        display_order=payload.display_order,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    invalidate_cms_caches()
    return AlumniConversationOut.model_validate(conv)


@admin_router.put("/conversations/{conv_id}", response_model=AlumniConversationOut)
def update_conversation(
    conv_id: int,
    payload: AlumniConversationUpdate,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    conv = db.query(AlumniConversation).filter(AlumniConversation.id == conv_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Alumni conversation not found")
    if payload.author_name is not None:
        conv.author_name = payload.author_name.strip()
    if payload.batch_and_degree is not None:
        conv.batch_and_degree = payload.batch_and_degree.strip()
    if payload.quote is not None:
        conv.quote = payload.quote.strip()
    if payload.is_featured is not None:
        conv.is_featured = payload.is_featured
    if payload.display_order is not None:
        conv.display_order = payload.display_order

    db.commit()
    db.refresh(conv)
    invalidate_cms_caches()
    return AlumniConversationOut.model_validate(conv)


@admin_router.delete("/conversations/{conv_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conv_id: int,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    conv = db.query(AlumniConversation).filter(AlumniConversation.id == conv_id).first()
    if not conv:
        raise HTTPException(status_code=404, detail="Alumni conversation not found")
    db.delete(conv)
    db.commit()
    invalidate_cms_caches()
    return None


def _send_inquiry_notification(inquiry: HelpdeskInquiry) -> None:
    """Optionally notify admin email via Brevo HTTPS API when configured; never fails the submission."""
    if not (settings.BREVO_API_KEY and settings.BREVO_API_KEY.strip() and settings.SMTP_FROM_EMAIL):
        return
    admin_recipient = settings.SMTP_FROM_EMAIL.strip()
    safe_name = html_lib.escape(inquiry.full_name)
    safe_email = html_lib.escape(inquiry.email)
    safe_srn = html_lib.escape(inquiry.srn or "N/A")
    safe_topic = html_lib.escape(inquiry.topic)
    safe_msg = html_lib.escape(inquiry.message).replace("\n", "<br/>")
    try:
        httpx.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={
                "api-key": settings.BREVO_API_KEY.strip(),
                "Content-Type": "application/json",
                "accept": "application/json",
            },
            json={
                "sender": {"name": "REVA AlumniSphere Helpdesk", "email": admin_recipient},
                "replyTo": {"email": inquiry.email, "name": inquiry.full_name},
                "to": [{"email": admin_recipient}],
                "subject": f"[Helpdesk #INQ-{inquiry.id}] {inquiry.topic} — {inquiry.full_name}",
                "htmlContent": (
                    f"<div style='font-family:Segoe UI,Arial,sans-serif;max-width:560px;padding:18px;border:1px solid #e5e7eb;border-radius:8px;'>"
                    f"<h3 style='color:#1e293b;margin-top:0;'>New Helpdesk Inquiry (#INQ-{inquiry.id})</h3>"
                    f"<p><strong>Name:</strong> {safe_name}<br/>"
                    f"<strong>Email:</strong> {safe_email}<br/>"
                    f"<strong>SRN:</strong> {safe_srn}<br/>"
                    f"<strong>Topic:</strong> {safe_topic}</p>"
                    f"<div style='background:#f8fafc;border:1px solid #e2e8f0;padding:12px;border-radius:6px;'>{safe_msg}</div>"
                    f"</div>"
                ),
            },
            timeout=5.0,
        )
    except Exception:
        pass


@router.post("/inquiries", response_model=HelpdeskInquiryOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("3/15minutes")
def submit_helpdesk_inquiry(
    request: Request,
    payload: HelpdeskInquiryCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    clean_srn = payload.srn.strip().upper() if payload.srn and payload.srn.strip() else None
    inquiry = HelpdeskInquiry(
        full_name=payload.full_name.strip(),
        email=str(payload.email).strip().lower(),
        srn=clean_srn,
        topic=payload.topic.strip(),
        message=payload.message.strip(),
        status="open",
    )
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)
    background_tasks.add_task(_send_inquiry_notification, inquiry)
    background_tasks.add_task(
        broadcast_notification,
        event_type="inquiry.created",
        title=f"New Helpdesk Inquiry #INQ-{inquiry.id}",
        message=f"{inquiry.topic} from {inquiry.full_name}",
        target_roles={"admin"},
        metadata={"inquiry_id": inquiry.id, "srn": inquiry.srn},
    )
    return HelpdeskInquiryOut.model_validate(inquiry)


@inquiries_admin_router.get("", response_model=HelpdeskInquiryAdminListOut)
@inquiries_admin_router.get("/", response_model=HelpdeskInquiryAdminListOut, include_in_schema=False)
def list_helpdesk_inquiries_admin(
    status_filter: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    open_count = db.query(HelpdeskInquiry).filter(HelpdeskInquiry.status == "open").count()
    query = db.query(HelpdeskInquiry)
    if status_filter and status_filter.strip().lower() in ("open", "resolved"):
        query = query.filter(HelpdeskInquiry.status == status_filter.strip().lower())
    rows = query.order_by(HelpdeskInquiry.created_at.desc(), HelpdeskInquiry.id.desc()).all()
    return HelpdeskInquiryAdminListOut(
        items=[HelpdeskInquiryOut.model_validate(r) for r in rows],
        open_count=open_count,
        total=len(rows),
    )


@inquiries_admin_router.patch("/{inquiry_id}", response_model=HelpdeskInquiryOut)
def update_helpdesk_inquiry_admin(
    inquiry_id: int,
    payload: HelpdeskInquiryUpdate,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    inquiry = db.query(HelpdeskInquiry).filter(HelpdeskInquiry.id == inquiry_id).first()
    if not inquiry:
        raise HTTPException(status_code=404, detail="Helpdesk inquiry not found")
    if payload.status is not None:
        inquiry.status = payload.status
    if "admin_notes" in payload.model_fields_set:
        inquiry.admin_notes = payload.admin_notes.strip() if payload.admin_notes else None
    db.commit()
    db.refresh(inquiry)
    return HelpdeskInquiryOut.model_validate(inquiry)


@inquiries_admin_router.delete("/{inquiry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_helpdesk_inquiry_admin(
    inquiry_id: int,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    inquiry = db.query(HelpdeskInquiry).filter(HelpdeskInquiry.id == inquiry_id).first()
    if not inquiry:
        raise HTTPException(status_code=404, detail="Helpdesk inquiry not found")
    db.delete(inquiry)
    db.commit()
    return None

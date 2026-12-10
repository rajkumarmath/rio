from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    AdministrativeUser,
    SiteSectionContent,
    AlumniConversation,
    CampusEvent,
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
)
from app.api.deps import get_current_admin
from app.services.cms_seed import ensure_cms_seeded

router = APIRouter()
admin_router = APIRouter()


@router.get("/portal-data", response_model=PortalDataResponse)
def get_portal_data(db: Session = Depends(get_db)):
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

    return PortalDataResponse(
        sections=sections,
        events=[CampusEventOut.model_validate(e) for e in events],
        conversations=[AlumniConversationOut.model_validate(c) for c in conversations],
    )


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
    return None

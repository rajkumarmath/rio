import re
import statistics
from collections import defaultdict
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.cache import app_cache
from app.database import get_db
from app.models import AlumniProfile, Department, GraduationBatch, Announcement, AdministrativeUser, AuditLog
from app.api.deps import get_current_admin

router = APIRouter()
public_stats_router = APIRouter()


def _normalize_program_name(raw_prog: str | None, dept_code: str | None = None) -> str:
    candidate = (raw_prog or dept_code or "Unassigned").strip()
    compact = re.sub(r"[^A-Z0-9]", "", candidate.upper())
    if compact == "AIDS":
        return "AI&DS"
    if compact == "AIML":
        return "AIML"
    return candidate


@router.get("/")
def get_admin_stats(db: Session = Depends(get_db), admin: AdministrativeUser = Depends(get_current_admin)):
    alumni_count = db.query(AlumniProfile).count()
    departments_count = db.query(Department).count()
    batches_count = db.query(GraduationBatch).count()
    announcements_count = db.query(Announcement).filter(Announcement.is_published == True).count()

    return {
        "alumni_count": alumni_count,
        "departments_count": departments_count,
        "batches_count": batches_count,
        "announcements_count": announcements_count,
    }


def _compute_placement_stats(db: Session):
    alumni = db.query(AlumniProfile).all()
    total_alumni = len(alumni)

    placed_records = [a for a in alumni if a.company and a.company.strip()]
    total_placed = len(placed_records)
    placement_percentage = round((total_placed / total_alumni) * 100, 1) if total_alumni > 0 else 0.0

    packages = [float(a.package_lpa) for a in placed_records if a.package_lpa is not None and a.package_lpa > 0]
    average_lpa = round(sum(packages) / len(packages), 2) if packages else None
    median_lpa = round(statistics.median(packages), 2) if packages else None
    highest_lpa = round(max(packages), 2) if packages else None

    # Breakdown by Program (AIML, AI&DS / AIDS, etc.) including per-branch Sections A, B, C
    prog_groups = defaultdict(list)
    for a in alumni:
        dept_code = a.department.code if a.department else None
        prog_key = _normalize_program_name(a.program, dept_code)
        prog_groups[prog_key].append(a)

    by_program = []
    for prog, members in sorted(prog_groups.items()):
        prog_placed = [m for m in members if m.company and m.company.strip()]
        prog_pkgs = [float(m.package_lpa) for m in prog_placed if m.package_lpa is not None and m.package_lpa > 0]

        branch_sec_groups = defaultdict(list)
        for m in members:
            sec_label = (m.section or "Unassigned").strip().upper()
            branch_sec_groups[sec_label].append(m)

        branch_sections = []
        for sec_label, sec_members in sorted(branch_sec_groups.items()):
            sec_placed_list = [sm for sm in sec_members if sm.company and sm.company.strip()]
            sec_pkgs = [float(sm.package_lpa) for sm in sec_placed_list if sm.package_lpa is not None and sm.package_lpa > 0]
            branch_sections.append({
                "section": sec_label,
                "total": len(sec_members),
                "placed": len(sec_placed_list),
                "placement_percentage": round((len(sec_placed_list) / len(sec_members)) * 100, 1) if sec_members else 0.0,
                "average_lpa": round(sum(sec_pkgs) / len(sec_pkgs), 2) if sec_pkgs else None,
                "highest_lpa": round(max(sec_pkgs), 2) if sec_pkgs else None,
            })

        by_program.append({
            "program": prog,
            "total": len(members),
            "placed": len(prog_placed),
            "placement_percentage": round((len(prog_placed) / len(members)) * 100, 1) if members else 0.0,
            "average_lpa": round(sum(prog_pkgs) / len(prog_pkgs), 2) if prog_pkgs else None,
            "highest_lpa": round(max(prog_pkgs), 2) if prog_pkgs else None,
            "sections": branch_sections,
        })

    # Breakdown by Section (A, B, C, etc.)
    sec_groups = defaultdict(list)
    for a in alumni:
        sec_key = (a.section or "Unassigned").strip().upper()
        sec_groups[sec_key].append(a)

    by_section = []
    for sec, members in sorted(sec_groups.items()):
        sec_placed = [m for m in members if m.company and m.company.strip()]
        by_section.append({
            "section": sec,
            "total": len(members),
            "placed": len(sec_placed),
            "placement_percentage": round((len(sec_placed) / len(members)) * 100, 1) if members else 0.0,
        })

    # Top hiring companies
    company_groups = defaultdict(list)
    for a in placed_records:
        comp_name = a.company.strip()
        company_groups[comp_name].append(a)

    top_companies = []
    for comp_name, hires in sorted(company_groups.items(), key=lambda item: (-len(item[1]), item[0].lower())):
        comp_pkgs = [float(m.package_lpa) for m in hires if m.package_lpa is not None and m.package_lpa > 0]
        top_companies.append({
            "company": comp_name,
            "hires": len(hires),
            "average_lpa": round(sum(comp_pkgs) / len(comp_pkgs), 2) if comp_pkgs else None,
            "highest_lpa": round(max(comp_pkgs), 2) if comp_pkgs else None,
        })

    mentors_count = sum(1 for a in alumni if a.open_to_mentor or a.is_mentor)
    claimed_count = sum(1 for a in alumni if a.is_claimed)

    return {
        "total_alumni": total_alumni,
        "total_placed": total_placed,
        "placement_percentage": placement_percentage,
        "average_lpa": average_lpa,
        "median_lpa": median_lpa,
        "highest_lpa": highest_lpa,
        "mentors_count": mentors_count,
        "claimed_count": claimed_count,
        "by_program": by_program,
        "by_section": by_section,
        "top_companies": top_companies[:25],
    }


@router.get("/audit-logs")
def list_audit_logs_admin(
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    action: str | None = None,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin),
):
    query = db.query(AuditLog)
    if action and action.strip():
        query = query.filter(AuditLog.action.ilike(f"%{action.strip()}%"))
    total = query.count()
    offset = (page - 1) * limit
    rows = query.order_by(AuditLog.id.desc()).offset(offset).limit(limit).all()
    return {
        "total": total,
        "page": page,
        "limit": limit,
        "items": [
            {
                "id": r.id,
                "actor_id": r.actor_id,
                "actor_role": r.actor_role,
                "action": r.action,
                "target_entity": r.target_entity or r.target_table,
                "target_id": r.target_id,
                "details": r.details_json or r.details,
                "ip_address": r.ip_address,
                "created_at": (r.created_at or r.timestamp).isoformat() if (r.created_at or r.timestamp) else None,
            }
            for r in rows
        ],
    }


@router.get("/placements")
def get_admin_placement_stats(db: Session = Depends(get_db), admin: AdministrativeUser = Depends(get_current_admin)):
    return _compute_placement_stats(db)


@public_stats_router.get("/placements")
def get_public_placement_stats(
    response: Response = None,
    db: Session = Depends(get_db),
):
    cached = app_cache.get("analytics", "placements_summary")
    if cached is not None:
        if response is not None:
            response.headers["X-Cache"] = "HIT"
        return cached
    stats_data = _compute_placement_stats(db)
    app_cache.set("analytics", "placements_summary", stats_data)
    if response is not None:
        response.headers["X-Cache"] = "MISS"
    return stats_data

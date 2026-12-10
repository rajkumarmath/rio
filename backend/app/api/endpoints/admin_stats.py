import statistics
from collections import defaultdict
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AlumniProfile, Department, GraduationBatch, Announcement, AdministrativeUser
from app.api.deps import get_current_admin

router = APIRouter()
public_stats_router = APIRouter()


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

    # Breakdown by Program (AIML vs AI&DS, etc.)
    prog_groups = defaultdict(list)
    for a in alumni:
        prog_key = (a.program or (a.department.code if a.department else None) or "Unassigned").strip()
        prog_groups[prog_key].append(a)

    by_program = []
    for prog, members in sorted(prog_groups.items()):
        prog_placed = [m for m in members if m.company and m.company.strip()]
        prog_pkgs = [float(m.package_lpa) for m in prog_placed if m.package_lpa is not None and m.package_lpa > 0]
        by_program.append({
            "program": prog,
            "total": len(members),
            "placed": len(prog_placed),
            "placement_percentage": round((len(prog_placed) / len(members)) * 100, 1) if members else 0.0,
            "average_lpa": round(sum(prog_pkgs) / len(prog_pkgs), 2) if prog_pkgs else None,
            "highest_lpa": round(max(prog_pkgs), 2) if prog_pkgs else None,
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


@router.get("/placements")
def get_admin_placement_stats(db: Session = Depends(get_db)):
    return _compute_placement_stats(db)


@public_stats_router.get("/placements")
def get_public_placement_stats(db: Session = Depends(get_db)):
    return _compute_placement_stats(db)

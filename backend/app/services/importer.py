import os
import re
from datetime import date, datetime, timedelta
from typing import Dict, Any, List, Optional, Tuple
import pandas as pd
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import AlumniProfile, Department, GraduationBatch, EmploymentHistory
from app.schemas.importer import ColumnMapping, PreviewRow, PreviewResponse, ImportResponse

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

BENGALURU_KEYWORDS = [
    "bengaluru", "bangalore", "yelahanka", "kattigenahalli", "rr nagar",
    "rajarajeshwari nagar", "whitefield", "koramangala", "indiranagar",
    "jayanagar", "malleshwaram", "marathahalli", "hebbal", "jp nagar",
    "btm", "electronic city", "banashankari", "basavanagudi", "vijayanagar",
    "hoskote", "devanahalli", "kengeri", "peenya", "jakkur", "sahakarnagar",
    "vidyaranyapura", "mathikere", "rajajinagar", "yeshwanthpur", "domlur",
    "hsr layout", "sarjapur", "bellandur", "kr puram", "mahadevapura",
]

CITY_CANONICAL_MAP = {
    "mysuru": "Mysuru", "mysore": "Mysuru",
    "mangaluru": "Mangaluru", "mangalore": "Mangaluru",
    "hubballi": "Hubballi", "hubli": "Hubballi",
    "belagavi": "Belagavi", "belgaum": "Belagavi",
    "kalaburagi": "Kalaburagi", "gulbarga": "Kalaburagi",
    "shivamogga": "Shivamogga", "shimoga": "Shivamogga",
    "tumakuru": "Tumakuru", "tumkur": "Tumakuru",
    "ballari": "Ballari", "bellary": "Ballari",
    "vijayapura": "Vijayapura", "bijapur": "Vijayapura",
    "davanagere": "Davangere", "davangere": "Davangere",
    "udupi": "Udupi", "hassan": "Hassan", "mandya": "Mandya",
    "kolar": "Kolar", "chikkamagaluru": "Chikkamagaluru",
    "chickmagalur": "Chikkamagaluru", "raichur": "Raichur",
    "bidar": "Bidar", "koppal": "Koppal", "chitradurga": "Chitradurga",
    "dharwad": "Dharwad", "karwar": "Karwar", "bagalkot": "Bagalkot",
    "gadag": "Gadag", "haveri": "Haveri", "kodagu": "Kodagu",
    "ramanagara": "Ramanagara", "chikkaballapur": "Chikkaballapur",
    "hyderabad": "Hyderabad", "secunderabad": "Hyderabad",
    "chennai": "Chennai", "mumbai": "Mumbai", "pune": "Pune",
    "new delhi": "New Delhi", "delhi": "New Delhi", "noida": "Noida",
    "gurugram": "Gurugram", "gurgaon": "Gurugram",
    "kolkata": "Kolkata", "kochi": "Kochi", "thiruvananthapuram": "Thiruvananthapuram",
    "anantapur": "Anantapur", "tirupati": "Tirupati", "kurnool": "Kurnool",
    "vijayawada": "Vijayawada", "visakhapatnam": "Visakhapatnam",
    "hindupur": "Hindupur", "hosur": "Hosur", "coimbatore": "Coimbatore",
    "salem": "Salem", "ahmedabad": "Ahmedabad", "jaipur": "Jaipur",
}

IGNORED_ADDRESS_TOKENS = {
    "india", "karnataka", "andhra pradesh", "telangana", "tamil nadu",
    "kerala", "maharashtra", "gujarat", "rajasthan", "uttar pradesh",
    "west bengal", "bihar", "odisha", "madhya pradesh", "pin", "pincode",
    "dist", "district", "tq", "taluk", "state", "ka", "ap", "ts", "tn", "kl",
}

UNPLACED_MARKERS = {"", "na", "n/a", "nil", "none", "-", "--", "not placed", "unplaced", "nan"}


def _clean_str(val: Any) -> Optional[str]:
    if val is None:
        return None
    if isinstance(val, float) and pd.isna(val):
        return None
    s = str(val).strip()
    if not s or s.lower() in {"nan", "none", "nat"}:
        return None
    return re.sub(r"\s+", " ", s).strip()


def clean_contact_no(val: Any) -> Optional[str]:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return None
    if isinstance(val, (int, float)):
        try:
            num = int(val)
            if num <= 0:
                return None
            return str(num)
        except (ValueError, OverflowError):
            pass
    s = _clean_str(val)
    if not s or s.lower() in UNPLACED_MARKERS:
        return None
    if re.fullmatch(r"\d+\.0+", s):
        s = s.split(".")[0]
    s = s.replace("\n", " ").strip()
    return s[:30]


def parse_dob(val: Any) -> Optional[date]:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return None
    if isinstance(val, pd.Timestamp):
        if pd.isna(val):
            return None
        return val.date()
    if isinstance(val, datetime):
        return val.date()
    if isinstance(val, date):
        return val
    if isinstance(val, (int, float)):
        # Excel serial date (roughly 1950..2030)
        if 18000 <= float(val) <= 50000:
            try:
                return (datetime(1899, 12, 30) + timedelta(days=float(val))).date()
            except Exception:
                return None

    s = _clean_str(val)
    if not s or s.lower() in UNPLACED_MARKERS:
        return None

    # Strip time portion if ISO timestamp
    if "T" in s:
        s = s.split("T")[0]
    elif " " in s and re.match(r"^\d{4}-\d{2}-\d{2}\s", s):
        s = s.split(" ")[0]

    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%Y-%m-%d", "%Y/%m/%d", "%d/%m/%y", "%d-%m-%y", "%m/%d/%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def parse_package_lpa(val: Any) -> Optional[float]:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return None
    if isinstance(val, (int, float)):
        num = float(val)
        return round(num, 2) if 0 < num < 500 else None
    s = _clean_str(val)
    if not s or s.lower() in UNPLACED_MARKERS:
        return None
    # Reject obvious non-package strings
    match = re.search(r"(\d+(?:\.\d+)?)", s.replace(",", ""))
    if not match:
        return None
    try:
        num = float(match.group(1))
        # Handle INR raw values like 650000 -> 6.5 LPA if accidentally entered
        if num >= 100000:
            num = num / 100000.0
        return round(num, 2) if 0 < num < 500 else None
    except ValueError:
        return None


def clean_company(val: Any) -> Optional[str]:
    s = _clean_str(val)
    if not s or s.lower() in UNPLACED_MARKERS:
        return None
    # Strip trailing parenthetical/dash package annotations if duplicated
    s = re.sub(r"\s*[-,(]\s*\d+(?:\.\d+)?\s*lpa\)?\s*$", "", s, flags=re.IGNORECASE).strip()
    return s[:150] if s and s.lower() not in UNPLACED_MARKERS else None


def extract_city_from_address(address: Optional[str]) -> Optional[str]:
    if not address:
        return None
    lowered = address.lower()
    for kw in BENGALURU_KEYWORDS:
        if kw in lowered:
            return "Bengaluru"
    for kw, canonical in CITY_CANONICAL_MAP.items():
        if re.search(rf"\b{re.escape(kw)}\b", lowered):
            return canonical

    # Heuristic trailing token extraction after stripping pin codes & states
    cleaned = re.sub(r"\b\d{6}\b", "", address)
    parts = [p.strip(" .-\n\t") for p in re.split(r"[,\n;]+", cleaned) if p.strip(" .-\n\t")]
    for token in reversed(parts):
        tok_low = token.lower()
        if tok_low in IGNORED_ADDRESS_TOKENS:
            continue
        if len(token) < 3 or token.isdigit():
            continue
        # Remove trailing state suffixes like "Karnataka"
        token = re.sub(r"\s+(karnataka|india)$", "", token, flags=re.IGNORECASE).strip()
        if token and token.lower() not in IGNORED_ADDRESS_TOKENS:
            return token[:100].title() if token.isupper() else token[:100]
    return None


def _split_name(full_name: str) -> Tuple[str, str]:
    parts = full_name.strip().split()
    if not parts:
        return "Alumni", ""
    if len(parts) == 1:
        return parts[0][:50], ""
    return parts[0][:50], " ".join(parts[1:])[:50]


def suggest_mapping(headers: List[str]) -> ColumnMapping:
    mapping = ColumnMapping()
    for h in headers:
        hl = re.sub(r"\s+", " ", str(h).lower().strip())
        if not mapping.srn and (hl in {"srn", "usn"} or "srn" in hl or "registration no" in hl):
            mapping.srn = h
        elif not mapping.name and hl in {"name", "student name", "full name", "alumni name"}:
            mapping.name = h
        elif not mapping.first_name and re.search(r"first.*name", hl):
            mapping.first_name = h
        elif not mapping.last_name and re.search(r"last.*name", hl):
            mapping.last_name = h
        elif not mapping.section and (hl == "section" or hl == "sec"):
            mapping.section = h
        elif not mapping.program and ("program" in hl or "branch" in hl):
            mapping.program = h
        elif not mapping.department_name and ("department" in hl or "dept" in hl or "course" in hl):
            mapping.department_name = h
        elif not mapping.reva_email and "reva" in hl and ("mail" in hl or "email" in hl):
            mapping.reva_email = h
        elif not mapping.personal_email and ("personal" in hl and ("mail" in hl or "email" in hl)):
            mapping.personal_email = h
        elif not mapping.email and ("email" in hl or "mail id" in hl):
            mapping.email = h
        elif not mapping.contact_no and ("contact" in hl or "phone" in hl or "mobile" in hl):
            mapping.contact_no = h
        elif not mapping.dob and ("date of birth" in hl or "dob" in hl or "birth" in hl):
            mapping.dob = h
        elif not mapping.company and ("placement details" in hl or "company" in hl or "employer" in hl or "organization" in hl):
            mapping.company = h
        elif not mapping.package_lpa and ("package" in hl or "lpa" in hl or "ctc" in hl):
            mapping.package_lpa = h
        elif not mapping.permanent_address and ("permanent address" in hl or "address" in hl):
            mapping.permanent_address = h
        elif not mapping.city and "city" in hl:
            mapping.city = h
        elif not mapping.location and "location" in hl:
            mapping.location = h
        elif not mapping.batch_year and ("batch" in hl or "year" in hl or "grad" in hl):
            mapping.batch_year = h
            mapping.graduation_year = h
        elif not mapping.bio and "bio" in hl:
            mapping.bio = h
        elif not mapping.linkedin_url and "linkedin" in hl:
            mapping.linkedin_url = h
        elif not mapping.job_title and ("title" in hl or "role" in hl or "designation" in hl or "position" in hl):
            mapping.job_title = h
    return mapping


def _detect_header_row(raw_df: pd.DataFrame) -> Tuple[int, List[str], Optional[int]]:
    """
    Scan rows dynamically to find the header row containing SRN + Name
    (or legacy CSV headers like First Name + Email). Also attempts to extract a 4-digit batch year
    from banner rows above the header.
    """
    inferred_year: Optional[int] = None
    max_scan = min(30, len(raw_df))

    for r_idx in range(max_scan):
        row_vals = [re.sub(r"\s+", " ", str(v)).strip() if pd.notna(v) else "" for v in raw_df.iloc[r_idx].tolist()]
        joined_low = " | ".join(v.lower() for v in row_vals if v)

        # Look for batch year in title banner rows
        if inferred_year is None:
            ym = re.search(r"\b(20\d{2})\b", joined_low)
            if ym:
                inferred_year = int(ym.group(1))

        has_srn = any(v.lower() in {"srn", "usn"} or "srn" in v.lower() for v in row_vals if v)
        has_name = any(v.lower() in {"name", "student name", "full name"} or "first name" in v.lower() for v in row_vals if v)
        has_email = any("email" in v.lower() or "mail" in v.lower() for v in row_vals if v)

        if (has_srn and has_name) or (has_name and has_email):
            # Deduplicate or replace blank header cells
            clean_headers = []
            seen = {}
            for idx, col_val in enumerate(row_vals):
                base = col_val if col_val else f"Unnamed_{idx}"
                if base in seen:
                    seen[base] += 1
                    base = f"{base}_{seen[base]}"
                else:
                    seen[base] = 0
                clean_headers.append(base)
            return r_idx, clean_headers, inferred_year

    # Fallback: row 0
    row_vals = [re.sub(r"\s+", " ", str(v)).strip() if pd.notna(v) else f"Column_{i}" for i, v in enumerate(raw_df.iloc[0].tolist())]
    return 0, row_vals, inferred_year


def _load_workbook_sheets(file_path: str) -> List[Tuple[str, pd.DataFrame, Optional[int]]]:
    sheets: List[Tuple[str, pd.DataFrame, Optional[int]]] = []
    filename_year = None
    fn_match = re.search(r"\b(20\d{2})\b", os.path.basename(file_path))
    if fn_match:
        filename_year = int(fn_match.group(1))

    if file_path.lower().endswith(".csv"):
        raw_df = pd.read_csv(file_path, header=None, dtype=object)
        if raw_df.empty:
            return []
        h_idx, headers, banner_year = _detect_header_row(raw_df)
        data_df = raw_df.iloc[h_idx + 1:].copy().reset_index(drop=True)
        data_df.columns = headers
        data_df = data_df.dropna(how="all")
        sheets.append(("CSV", data_df, banner_year or filename_year))
        return sheets

    workbook = pd.read_excel(file_path, sheet_name=None, header=None, dtype=object)
    for sheet_name, raw_df in workbook.items():
        if raw_df is None or raw_df.empty:
            continue
        h_idx, headers, banner_year = _detect_header_row(raw_df)
        data_df = raw_df.iloc[h_idx + 1:].copy().reset_index(drop=True)
        data_df.columns = headers
        data_df = data_df.dropna(how="all")
        if not data_df.empty:
            sheets.append((str(sheet_name), data_df, banner_year or filename_year))
    return sheets


def _extract_normalized_record(
    row_dict: Dict[str, Any],
    mapping: ColumnMapping,
    sheet_name: str,
    default_batch_year: Optional[int],
) -> Tuple[Dict[str, Any], List[str]]:
    errors: List[str] = []

    srn = _clean_str(row_dict.get(mapping.srn)) if mapping.srn else None
    if srn:
        srn = srn.upper().replace(" ", "")

    full_name = _clean_str(row_dict.get(mapping.name)) if mapping.name else None
    first_name = _clean_str(row_dict.get(mapping.first_name)) if mapping.first_name else None
    last_name = _clean_str(row_dict.get(mapping.last_name)) if mapping.last_name else None

    if full_name and (not first_name):
        first_name, parsed_last = _split_name(full_name)
        if not last_name:
            last_name = parsed_last
    elif first_name and not full_name:
        full_name = f"{first_name} {last_name or ''}".strip()

    if not first_name:
        errors.append("Missing student/alumni name")
    # Legacy CSV compatibility: only require last_name if SRN is absent and First/Last schema used
    if mapping.last_name and not mapping.name and not last_name:
        errors.append("Missing last name")

    reva_email = _clean_str(row_dict.get(mapping.reva_email)) if mapping.reva_email else None
    personal_email = _clean_str(row_dict.get(mapping.personal_email)) if mapping.personal_email else None
    legacy_email = _clean_str(row_dict.get(mapping.email)) if mapping.email else None

    if reva_email:
        reva_email = reva_email.lower()
    if personal_email:
        personal_email = personal_email.lower()
    if legacy_email:
        legacy_email = legacy_email.lower()

    # Determine primary email
    primary_email = reva_email or personal_email or legacy_email
    if not primary_email:
        if srn:
            primary_email = f"{srn.lower()}@reva.edu.in"
        else:
            errors.append("Missing email or SRN")
    elif "@" not in primary_email or "." not in primary_email:
        errors.append("Invalid email format")

    # Program & Department
    program = _clean_str(row_dict.get(mapping.program)) if mapping.program else None
    dept_name = _clean_str(row_dict.get(mapping.department_name)) if mapping.department_name else None
    if not program and sheet_name not in {"CSV", "Sheet1", "Sheet"}:
        program = sheet_name.strip()
    if not dept_name and program:
        dept_name = program

    section = _clean_str(row_dict.get(mapping.section)) if mapping.section else None
    if section:
        section = section.upper()[:20]

    # Batch year
    year_col = mapping.batch_year or mapping.graduation_year
    batch_year: Optional[int] = None
    if year_col:
        raw_yr = _clean_str(row_dict.get(year_col))
        if raw_yr:
            try:
                y = int(float(raw_yr))
                if 1950 <= y <= 2100:
                    batch_year = y
                else:
                    errors.append("Invalid graduation year")
            except ValueError:
                errors.append("Graduation year must be a number")
    if batch_year is None and default_batch_year:
        batch_year = default_batch_year

    contact_col = mapping.contact_no or mapping.phone
    contact_no = clean_contact_no(row_dict.get(contact_col)) if contact_col else None
    dob = parse_dob(row_dict.get(mapping.dob)) if mapping.dob else None

    raw_company = row_dict.get(mapping.company) if mapping.company else None
    company = clean_company(raw_company)
    package_lpa = parse_package_lpa(row_dict.get(mapping.package_lpa)) if mapping.package_lpa else None
    # Fallback: extract LPA from Placement Details cell if package_lpa column wasn't populated
    if package_lpa is None and company and raw_company:
        raw_comp_str = _clean_str(raw_company)
        if raw_comp_str and re.search(r"lpa", raw_comp_str, re.IGNORECASE):
            package_lpa = parse_package_lpa(raw_comp_str)

    permanent_address = _clean_str(row_dict.get(mapping.permanent_address)) if mapping.permanent_address else None
    city = _clean_str(row_dict.get(mapping.city)) if mapping.city else None
    location = _clean_str(row_dict.get(mapping.location)) if mapping.location else None
    if not city:
        city = extract_city_from_address(permanent_address) or location
    if not location and city:
        location = city

    bio = _clean_str(row_dict.get(mapping.bio)) if mapping.bio else None
    linkedin_url = _clean_str(row_dict.get(mapping.linkedin_url)) if mapping.linkedin_url else None
    job_title = _clean_str(row_dict.get(mapping.job_title)) if mapping.job_title else None

    record = {
        "srn": srn,
        "name": full_name,
        "first_name": first_name or "",
        "last_name": last_name or "",
        "section": section,
        "program": program,
        "dept_name": dept_name,
        "batch_year": batch_year,
        "email": primary_email,
        "reva_email": reva_email,
        "personal_email": personal_email or (legacy_email if legacy_email and "reva.edu" not in legacy_email else None),
        "contact_no": contact_no,
        "dob": dob,
        "company": company,
        "package_lpa": package_lpa,
        "permanent_address": permanent_address,
        "city": city,
        "location": location,
        "bio": bio,
        "linkedin_url": linkedin_url,
        "job_title": job_title,
    }
    return record, errors


def _serialize_row_dict(d: Dict[str, Any]) -> Dict[str, Any]:
    out = {}
    for k, v in d.items():
        if pd.isna(v) if not isinstance(v, (list, dict)) else False:
            out[str(k)] = ""
        elif isinstance(v, (datetime, date, pd.Timestamp)):
            out[str(k)] = v.strftime("%Y-%m-%d")
        else:
            out[str(k)] = v if v is not None else ""
    return out


def process_file_preview(file_path: str, db: Session) -> PreviewResponse:
    sheets = _load_workbook_sheets(file_path)
    if not sheets:
        raise ValueError("Uploaded file has no readable rows or sheets.")

    existing_srns = {
        s[0].upper(): True
        for s in db.query(AlumniProfile.srn).filter(AlumniProfile.srn.isnot(None)).all()
        if s[0]
    }
    existing_emails = {
        e[0].lower(): True
        for e in db.query(AlumniProfile.email).all()
        if e[0]
    }
    batch_map = {b.id: b.year for b in db.query(GraduationBatch).all()}
    existing_fuzzy = {
        f"{fn.lower().strip()}_{(ln or '').lower().strip()}_{batch_map[bid]}"
        for fn, ln, bid in db.query(AlumniProfile.first_name, AlumniProfile.last_name, AlumniProfile.batch_id).all()
        if fn and bid in batch_map
    }

    all_preview_rows: List[PreviewRow] = []
    sheets_processed: List[str] = []
    first_headers: List[str] = []
    first_mapping = ColumnMapping()

    valid_rows = 0
    update_rows = 0
    invalid_rows = 0
    duplicate_rows = 0
    seen_srns_in_file = set()
    seen_emails_in_file = set()

    for s_idx, (sheet_name, df, inferred_year) in enumerate(sheets):
        sheets_processed.append(sheet_name)
        headers = [str(c) for c in df.columns.tolist()]
        mapping = suggest_mapping(headers)
        if s_idx == 0:
            first_headers = headers
            first_mapping = mapping

        for idx, row in df.iterrows():
            raw_dict = row.to_dict()
            rec, errors = _extract_normalized_record(raw_dict, mapping, sheet_name, inferred_year)

            srn = rec["srn"]
            email = rec["email"]
            is_duplicate = False
            possible_match = False
            action = "insert"

            if errors:
                action = "error"
                invalid_rows += 1
            else:
                if srn:
                    if srn in seen_srns_in_file:
                        is_duplicate = True
                        action = "skip"
                        duplicate_rows += 1
                        errors.append(f"Duplicate SRN {srn} in uploaded file")
                    else:
                        seen_srns_in_file.add(srn)
                        if srn in existing_srns:
                            action = "update"
                            update_rows += 1
                        else:
                            valid_rows += 1
                else:
                    # Legacy email-based deduplication
                    if email in seen_emails_in_file or email in existing_emails:
                        is_duplicate = True
                        action = "skip"
                        duplicate_rows += 1
                        errors.append("Exact duplicate found (email exists)")
                    else:
                        seen_emails_in_file.add(email)
                        if rec["batch_year"]:
                            fk = f"{rec['first_name'].lower()}_{rec['last_name'].lower()}_{rec['batch_year']}"
                            if fk in existing_fuzzy:
                                possible_match = True
                        valid_rows += 1

            all_preview_rows.append(
                PreviewRow(
                    row_index=int(idx) + 1,
                    sheet_name=sheet_name,
                    data=_serialize_row_dict(raw_dict),
                    is_valid=(len(errors) == 0),
                    errors=errors,
                    is_duplicate=is_duplicate,
                    possible_match=possible_match,
                    action=action,
                )
            )

    return PreviewResponse(
        headers=first_headers,
        suggested_mapping=first_mapping,
        rows=all_preview_rows[:250],  # cap preview payload for browser responsiveness
        total_rows=len(all_preview_rows),
        valid_rows=valid_rows,
        update_rows=update_rows,
        invalid_rows=invalid_rows,
        duplicate_rows=duplicate_rows,
        sheets_processed=sheets_processed,
        file_id=os.path.basename(file_path),
    )


def _get_or_create_department(dept_cache: Dict[str, Department], dept_name: str, db: Session) -> Optional[int]:
    if not dept_name:
        return None
    key = dept_name.strip().lower()
    if key not in dept_cache:
        code = re.sub(r"[^A-Z0-9&]", "", dept_name.upper())[:20] or dept_name[:10].upper()
        # Avoid code collision
        existing_code = db.query(Department).filter(Department.code == code).first()
        if existing_code:
            dept_cache[key] = existing_code
            return existing_code.id
        new_dept = Department(name=dept_name[:100], code=code)
        db.add(new_dept)
        db.flush()
        dept_cache[key] = new_dept
    return dept_cache[key].id


def _get_or_create_batch(batch_cache: Dict[int, GraduationBatch], year: Optional[int], db: Session) -> Optional[int]:
    if not year:
        return None
    if year not in batch_cache:
        new_batch = GraduationBatch(year=year)
        db.add(new_batch)
        db.flush()
        batch_cache[year] = new_batch
    return batch_cache[year].id


def perform_import(file_id: str, mapping: Optional[ColumnMapping], db: Session) -> ImportResponse:
    file_path = os.path.join(UPLOAD_DIR, file_id)
    if not os.path.exists(file_path):
        raise FileNotFoundError("Import file not found or expired.")

    sheets = _load_workbook_sheets(file_path)
    if not sheets:
        raise ValueError("Uploaded file contains no importable data.")

    dept_cache = {d.name.lower(): d for d in db.query(Department).all()}
    batch_cache = {b.year: b for b in db.query(GraduationBatch).all()}

    sheets_processed: List[str] = []
    inserted_count = 0
    updated_count = 0
    skipped_count = 0
    failed_count = 0
    skipped_rows_with_errors: List[Dict[str, Any]] = []
    total_processed = 0

    try:
        with db.begin_nested():
            for s_idx, (sheet_name, df, inferred_year) in enumerate(sheets):
                sheets_processed.append(sheet_name)
                headers = [str(c) for c in df.columns.tolist()]
                # Use provided mapping only on single-sheet/first-sheet if compatible; otherwise auto-detect per sheet
                sheet_mapping = mapping if (mapping is not None and s_idx == 0 and len(sheets) == 1) else suggest_mapping(headers)

                for idx, row in df.iterrows():
                    total_processed += 1
                    row_num = int(idx) + 1
                    rec, errors = _extract_normalized_record(row.to_dict(), sheet_mapping, sheet_name, inferred_year)

                    if errors:
                        failed_count += 1
                        skipped_rows_with_errors.append({
                            "sheet": sheet_name,
                            "row": row_num,
                            "srn": rec.get("srn"),
                            "errors": errors,
                        })
                        continue

                    srn = rec["srn"]
                    email = rec["email"]

                    existing: Optional[AlumniProfile] = None
                    if srn:
                        existing = db.query(AlumniProfile).filter(func.upper(AlumniProfile.srn) == srn.upper()).first()
                    if existing is None and email:
                        existing = db.query(AlumniProfile).filter(func.lower(AlumniProfile.email) == email.lower()).first()

                    dept_id = _get_or_create_department(dept_cache, rec["dept_name"], db)
                    batch_id = _get_or_create_batch(batch_cache, rec["batch_year"], db)

                    if existing is not None:
                        if not srn:
                            # Legacy email-only CSV behavior skips exact email duplicates
                            skipped_count += 1
                            skipped_rows_with_errors.append({
                                "sheet": sheet_name,
                                "row": row_num,
                                "email": email,
                                "errors": ["Duplicate email skipped"],
                            })
                            continue

                        # Smart SRN Upsert: update institutional fields ONLY, preserve user-edited profile & privacy fields
                        existing.srn = srn
                        if rec["name"]:
                            existing.name = rec["name"]
                        if rec["first_name"]:
                            existing.first_name = rec["first_name"]
                        if rec["last_name"] is not None:
                            existing.last_name = rec["last_name"]
                        if rec["section"]:
                            existing.section = rec["section"]
                        if rec["program"]:
                            existing.program = rec["program"]
                        if rec["batch_year"]:
                            existing.batch_year = rec["batch_year"]
                        if rec["reva_email"]:
                            existing.reva_email = rec["reva_email"]
                        if rec["personal_email"] and not existing.personal_email:
                            existing.personal_email = rec["personal_email"]
                        if rec["contact_no"]:
                            existing.contact_no = rec["contact_no"]
                            existing.phone = rec["contact_no"]
                        if rec["dob"]:
                            existing.dob = rec["dob"]
                        if rec["permanent_address"]:
                            existing.permanent_address = rec["permanent_address"]
                        if rec["company"]:
                            existing.company = rec["company"]
                        if rec["package_lpa"] is not None:
                            existing.package_lpa = rec["package_lpa"]
                        if dept_id:
                            existing.department_id = dept_id
                        if batch_id:
                            existing.batch_id = batch_id
                        if not existing.is_claimed:
                            if rec["city"]:
                                existing.city = rec["city"]
                                existing.location = rec["city"]
                            if rec["bio"] and not existing.bio:
                                existing.bio = rec["bio"]

                        # Sync current employment record if company provided
                        if rec["company"]:
                            curr_emp = db.query(EmploymentHistory).filter(
                                EmploymentHistory.alumni_id == existing.id,
                                EmploymentHistory.is_current == True,
                            ).first()
                            if curr_emp:
                                curr_emp.company = rec["company"]
                            else:
                                db.add(EmploymentHistory(
                                    alumni_id=existing.id,
                                    company=rec["company"],
                                    title=existing.job_role or rec["job_title"] or "Placed Graduate",
                                    is_current=True,
                                ))

                        updated_count += 1
                        continue

                    # Ensure unique email for new insert
                    unique_email = email
                    if db.query(AlumniProfile).filter(func.lower(AlumniProfile.email) == unique_email.lower()).first():
                        if srn:
                            unique_email = f"{srn.lower()}@reva.edu.in"
                        else:
                            skipped_count += 1
                            continue

                    profile = AlumniProfile(
                        srn=srn,
                        name=rec["name"],
                        first_name=rec["first_name"],
                        last_name=rec["last_name"],
                        section=rec["section"],
                        program=rec["program"],
                        batch_year=rec["batch_year"],
                        email=unique_email,
                        reva_email=rec["reva_email"],
                        personal_email=rec["personal_email"],
                        contact_no=rec["contact_no"],
                        phone=rec["contact_no"],
                        dob=rec["dob"],
                        permanent_address=rec["permanent_address"],
                        city=rec["city"],
                        location=rec["location"],
                        company=rec["company"],
                        job_role=rec["job_title"],
                        package_lpa=rec["package_lpa"],
                        bio=rec["bio"],
                        linkedin_url=rec["linkedin_url"],
                        is_claimed=False,
                        department_id=dept_id,
                        batch_id=batch_id,
                    )
                    db.add(profile)
                    db.flush()

                    if rec["company"] or rec["job_title"]:
                        db.add(EmploymentHistory(
                            alumni_id=profile.id,
                            company=rec["company"] or "Current Organization",
                            title=rec["job_title"] or "Placed Graduate",
                            is_current=True,
                        ))

                    inserted_count += 1

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)

    return ImportResponse(
        sheets_processed=sheets_processed,
        inserted_count=inserted_count,
        updated_count=updated_count,
        skipped_rows_with_errors=skipped_rows_with_errors,
        total_processed=total_processed,
        inserted=inserted_count,
        skipped=skipped_count,
        failed=failed_count,
    )

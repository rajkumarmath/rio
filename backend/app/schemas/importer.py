from pydantic import BaseModel
from typing import List, Dict, Any, Optional


class ColumnMapping(BaseModel):
    srn: Optional[str] = None
    name: Optional[str] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    section: Optional[str] = None
    program: Optional[str] = None
    batch_year: Optional[str] = None
    email: Optional[str] = None
    reva_email: Optional[str] = None
    personal_email: Optional[str] = None
    phone: Optional[str] = None
    contact_no: Optional[str] = None
    dob: Optional[str] = None
    location: Optional[str] = None
    city: Optional[str] = None
    permanent_address: Optional[str] = None
    bio: Optional[str] = None
    department_name: Optional[str] = None
    graduation_year: Optional[str] = None
    company: Optional[str] = None
    package_lpa: Optional[str] = None
    job_title: Optional[str] = None
    linkedin_url: Optional[str] = None


class PreviewRow(BaseModel):
    row_index: int
    sheet_name: Optional[str] = None
    data: Dict[str, Any]
    is_valid: bool
    errors: List[str]
    is_duplicate: bool = False
    possible_match: bool = False
    action: str = "insert"  # "insert" | "update" | "skip" | "error"


class PreviewResponse(BaseModel):
    headers: List[str]
    suggested_mapping: ColumnMapping
    rows: List[PreviewRow]
    total_rows: int
    valid_rows: int
    update_rows: int = 0
    invalid_rows: int
    duplicate_rows: int
    sheets_processed: List[str] = []
    file_id: str  # For tracking the temp file during the session


class ImportRequest(BaseModel):
    file_id: str
    mapping: Optional[ColumnMapping] = None


class ImportResponse(BaseModel):
    sheets_processed: List[str] = []
    inserted_count: int = 0
    updated_count: int = 0
    skipped_rows_with_errors: List[Dict[str, Any]] = []
    # Backward-compatible fields
    total_processed: int = 0
    inserted: int = 0
    skipped: int = 0
    failed: int = 0

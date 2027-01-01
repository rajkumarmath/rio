import uuid
import os
from typing import Dict, Any
from fastapi import APIRouter, BackgroundTasks, Depends, Request, UploadFile, File, HTTPException, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_admin, get_db
from app.core.cache import invalidate_alumni_caches
from app.database import SessionLocal
from app.models import AdministrativeUser
from app.schemas.importer import PreviewResponse, ImportRequest, ImportResponse
from app.services.audit import record_audit_log, get_client_ip
from app.services.importer import process_file_preview, perform_import, UPLOAD_DIR
from app.services.webhooks import dispatch_signed_webhook
from app.api.endpoints.notifications import broadcast_notification

router = APIRouter()

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
_IMPORT_JOBS: Dict[str, Dict[str, Any]] = {}


@router.post("/preview", response_model=PreviewResponse)
async def preview_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin)
):
    if not file.filename or not file.filename.lower().endswith((".csv", ".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="Invalid file format. Only CSV and Excel are supported.")

    file_content = bytearray()
    while chunk := await file.read(1024 * 1024):
        file_content.extend(chunk)
        if len(file_content) > MAX_FILE_SIZE:
            raise HTTPException(status_code=400, detail="File too large. Maximum size is 10MB.")

    safe_filename = os.path.basename(file.filename)
    file_id = f"{uuid.uuid4()}_{safe_filename}"
    file_path = os.path.join(UPLOAD_DIR, file_id)

    with open(file_path, "wb") as f:
        f.write(file_content)

    try:
        response = process_file_preview(file_path, db)
        return response
    except Exception as e:
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(status_code=400, detail=f"Error parsing file: {str(e)}")


def _run_background_import(job_id: str, file_id: str, mapping: dict, admin_id: int, ip_addr: str | None) -> None:
    db = SessionLocal()
    try:
        result = perform_import(file_id, mapping, db)
        record_audit_log(
            db,
            actor_id=f"admin:{admin_id}",
            actor_role="admin",
            action="BULK_IMPORT_ALUMNI_ASYNC",
            target_entity="alumni_profiles",
        details={
            "inserted": getattr(result, "inserted_count", 0) if not isinstance(result, dict) else result.get("inserted_count", 0),
            "updated": getattr(result, "updated_count", 0) if not isinstance(result, dict) else result.get("updated_count", 0),
            "sheets": getattr(result, "sheets_processed", []) if not isinstance(result, dict) else result.get("sheets_processed", []),
        },
            ip_address=ip_addr,
            admin_id=admin_id,
            commit=True,
        )
        _IMPORT_JOBS[job_id] = {"status": "completed", "result": result}
        invalidate_alumni_caches()
    except Exception as exc:
        db.rollback()
        _IMPORT_JOBS[job_id] = {"status": "failed", "error": str(exc)}
    finally:
        db.close()


@router.post("/import/async", status_code=status.HTTP_202_ACCEPTED)
def execute_import_async(
    http_request: Request,
    request: ImportRequest,
    background_tasks: BackgroundTasks,
    admin: AdministrativeUser = Depends(get_current_admin),
):
    job_id = str(uuid.uuid4())
    _IMPORT_JOBS[job_id] = {"status": "processing"}
    background_tasks.add_task(
        _run_background_import,
        job_id,
        request.file_id,
        request.mapping,
        admin.id,
        get_client_ip(http_request),
    )
    return {"job_id": job_id, "status": "processing"}


@router.get("/status/{job_id}")
def get_import_job_status(
    job_id: str,
    admin: AdministrativeUser = Depends(get_current_admin),
):
    job = _IMPORT_JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Import job not found")
    return {"job_id": job_id, **job}


@router.post("/import", response_model=ImportResponse)
def execute_import(
    http_request: Request,
    request: ImportRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    admin: AdministrativeUser = Depends(get_current_admin)
):
    try:
        response = perform_import(request.file_id, request.mapping, db)
        record_audit_log(
            db,
            actor_id=f"admin:{admin.id}",
            actor_role="admin",
            action="BULK_IMPORT_ALUMNI",
            target_entity="alumni_profiles",
            details={
                "inserted": getattr(response, "inserted_count", 0) if not isinstance(response, dict) else response.get("inserted_count", 0),
                "updated": getattr(response, "updated_count", 0) if not isinstance(response, dict) else response.get("updated_count", 0),
                "sheets": getattr(response, "sheets_processed", []) if not isinstance(response, dict) else response.get("sheets_processed", []),
            },
            ip_address=get_client_ip(http_request),
            admin_id=admin.id,
            commit=True,
        )
        _ins = getattr(response, "inserted_count", 0) if not isinstance(response, dict) else response.get("inserted_count", 0)
        _upd = getattr(response, "updated_count", 0) if not isinstance(response, dict) else response.get("updated_count", 0)
        background_tasks.add_task(
            dispatch_signed_webhook,
            "alumni.bulk_imported",
            {
                "inserted_count": _ins,
                "updated_count": _upd,
            },
        )
        background_tasks.add_task(
            broadcast_notification,
            event_type="alumni.bulk_imported",
            title="Workbook Import Completed",
            message=f"Inserted {_ins}, updated {_upd} records.",
            target_roles={"admin"},
        )
        invalidate_alumni_caches()
        return response
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=f"Error during import: {str(e)}")

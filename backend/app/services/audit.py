from typing import Optional, Dict, Any
from fastapi import Request
from sqlalchemy import event
from sqlalchemy.orm import Session

from app.models import AuditLog


@event.listens_for(AuditLog, "before_update")
def _prevent_audit_log_update(mapper, connection, target):
    raise PermissionError("Audit logs are strictly append-only and cannot be modified.")


@event.listens_for(AuditLog, "before_delete")
def _prevent_audit_log_delete(mapper, connection, target):
    raise PermissionError("Audit logs are strictly append-only and cannot be deleted.")


def get_client_ip(request: Optional[Request]) -> Optional[str]:
    if request is None:
        return None
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    if request.client:
        return str(request.client.host)[:64]
    return None


def record_audit_log(
    db: Session,
    *,
    actor_id: Optional[str],
    actor_role: str,
    action: str,
    target_entity: str,
    target_id: Optional[int] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    admin_id: Optional[int] = None,
    commit: bool = False,
) -> AuditLog:
    """Append an immutable audit log entry inside the active SQLAlchemy session."""
    entry = AuditLog(
        admin_id=admin_id,
        actor_id=str(actor_id) if actor_id is not None else None,
        actor_role=actor_role,
        action=action[:80],
        target_table=target_entity[:60],
        target_entity=target_entity[:60],
        target_id=target_id,
        details=details,
        details_json=details,
        ip_address=ip_address,
    )
    db.add(entry)
    if commit:
        db.commit()
    return entry

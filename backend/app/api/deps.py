from typing import Optional, Dict, Any, Callable
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
import jwt
from sqlalchemy.orm import Session
from app.core.config import settings
from app.database import get_db
from app.models import AdministrativeUser, AlumniProfile

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/api/auth/token", auto_error=False)


def _resolve_user_from_token(token: str, db: Session) -> Optional[Dict[str, Any]]:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        sub: str = str(payload.get("sub", ""))
        if not sub:
            return None
    except jwt.InvalidTokenError:
        return None

    if sub.startswith("alumni:"):
        try:
            alumni_id = int(sub.split(":")[1])
        except (ValueError, IndexError):
            return None
        alumnus = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
        if not alumnus:
            return None
        return {"role": "alumni", "user": alumnus, "alumni_id": alumnus.id, "user_id": f"alumni:{alumnus.id}"}

    if sub.startswith("student:"):
        try:
            student_id = int(sub.split(":")[1])
        except (ValueError, IndexError):
            return None
        student = db.query(AlumniProfile).filter(AlumniProfile.id == student_id).first()
        if not student:
            return None
        return {"role": "student", "user": student, "student_id": student.id, "user_id": f"student:{student.id}"}

    raw_admin_id = sub.split(":")[1] if sub.startswith("admin:") else sub
    try:
        admin_id = int(raw_admin_id)
        admin = db.query(AdministrativeUser).filter(AdministrativeUser.id == admin_id).first()
        if admin:
            return {"role": "admin", "user": admin, "admin_id": admin.id, "user_id": f"admin:{admin.id}"}
    except ValueError:
        pass

    return None


def get_optional_current_user(
    token: Optional[str] = Depends(oauth2_scheme_optional),
    db: Session = Depends(get_db)
) -> Optional[Dict[str, Any]]:
    if not token:
        return None
    return _resolve_user_from_token(token, db)


def get_current_user(
    token: Optional[str] = Depends(oauth2_scheme_optional),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        sub = str(payload.get("sub", ""))
        if not sub:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authentication token")
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired. Please sign in again.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials")

    resolved = _resolve_user_from_token(token, db)
    if not resolved:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized access")
    return resolved


def require_roles(*allowed_roles: str) -> Callable[..., Dict[str, Any]]:
    """Centralized Role-Based Access Control (RBAC) dependency for admin, alumni, and student roles."""
    normalized_allowed = {r.strip().lower() for r in allowed_roles}

    def _rbac_checker(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        role = str(current_user.get("role", "")).lower()
        if role not in normalized_allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Allowed roles: {', '.join(sorted(normalized_allowed))}.",
            )
        return current_user

    return _rbac_checker


def get_current_alumni(
    current_user: Dict[str, Any] = Depends(require_roles("alumni"))
) -> AlumniProfile:
    return current_user["user"]


def get_current_student(
    current_user: Dict[str, Any] = Depends(require_roles("student"))
) -> AlumniProfile:
    return current_user["user"]


def get_current_admin(
    current_user: Dict[str, Any] = Depends(require_roles("admin"))
) -> AdministrativeUser:
    return current_user["user"]


def verify_alumni_or_admin(
    alumni_id: int,
    current_user: Dict[str, Any] = Depends(require_roles("admin", "alumni")),
) -> Dict[str, Any]:
    """
    Enforces strict RBAC + ownership control:
    Only the verified alumni matching alumni_id, or an authorized administrator,
    can modify this alumni profile.
    """
    if current_user["role"] == "alumni":
        if int(current_user.get("alumni_id", -1)) != int(alumni_id):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. You are only authorized to modify your own alumni profile.",
            )
        return {"role": "alumni", "user": current_user["user"], "alumni_id": current_user["alumni_id"]}

    return {"role": "admin", "user": current_user["user"], "admin_id": current_user["admin_id"]}

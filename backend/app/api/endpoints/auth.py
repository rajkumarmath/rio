import random
import secrets
import smtplib
from datetime import datetime, timedelta, timezone, date
from email.message import EmailMessage
from typing import Optional, Union
from urllib.parse import urlencode
import httpx
import jwt
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.database import get_db
from app.models import AdministrativeUser, AlumniProfile, RefreshToken
from app.core.cache import invalidate_alumni_caches
from app.core.config import settings
from app.core.rate_limit import limiter, enforce_account_otp_rate_limit
from app.core.security import (
    verify_password,
    create_access_token,
    get_password_hash,
    generate_refresh_token,
    hash_refresh_token,
    get_refresh_token_expiry,
)
from app.services.audit import record_audit_log, get_client_ip
from app.services.importer import parse_dob
from app.services.webhooks import dispatch_signed_webhook
from app.api.endpoints.notifications import broadcast_notification

router = APIRouter()


def _create_token_pair(
    db: Session,
    *,
    user_id: str,
    subject: str,
    expires_minutes: Optional[int] = None,
) -> tuple[str, str]:
    access_token = create_access_token(subject=subject, expires_minutes=expires_minutes)
    raw_refresh = generate_refresh_token()
    db.add(
        RefreshToken(
            user_id=user_id,
            token_hash=hash_refresh_token(raw_refresh),
            expires_at=get_refresh_token_expiry(),
            revoked=False,
        )
    )
    return access_token, raw_refresh


class RefreshTokenRequest(BaseModel):
    refresh_token: Optional[str] = None


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None


class ClaimInitiateRequest(BaseModel):
    srn: str
    dob: Union[date, str]
    prefer_personal: bool = False


class ClaimVerifyRequest(BaseModel):
    srn: str
    otp: str
    password: str


class ForgotPasswordInitiateRequest(BaseModel):
    srn_or_email: str
    dob: Union[date, str]
    prefer_personal: bool = False


class ForgotPasswordResetRequest(BaseModel):
    srn: str
    otp: str
    new_password: str


def _mask_email(email: str) -> str:
    if not email or "@" not in email:
        return "r***@reva.edu.in"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "***"
    else:
        masked_local = local[:2] + "*" * min(6, len(local) - 2)
    return f"{masked_local}@{domain}"


def _select_otp_email(alumnus: AlumniProfile, prefer_personal: bool = False) -> Optional[str]:
    """
    Prioritize @gmail.com over Microsoft 365 / Outlook (@reva.edu.in, @outlook.com, @hotmail.com)
    so Brevo emails are not silently dropped by strict freemail-sender DMARC alignment.
    """
    personal = (alumnus.personal_email or "").strip()
    reva = (alumnus.reva_email or "").strip()
    primary = (alumnus.email or "").strip()
    candidates = [c for c in (personal, reva, primary) if c]
    if not candidates:
        return None

    if prefer_personal and personal:
        return personal

    for addr in candidates:
        if addr.lower().endswith("@gmail.com"):
            return addr

    # Next prefer non-Microsoft/institutional personal email if available
    outlook_domains = ("@reva.edu.in", "@outlook.com", "@hotmail.com", "@live.com")
    for addr in candidates:
        if not any(addr.lower().endswith(dom) for dom in outlook_domains):
            return addr

    return personal or reva or primary


def _send_otp_email(to_email: str, srn: str, otp: str, purpose: str = "claim") -> bool:
    label = "Profile Claim" if purpose == "claim" else "Password Reset"
    subject = f"REVA AlumniSphere {label} Verification OTP"
    sender_email = settings.SMTP_FROM_EMAIL or settings.SMTP_USER or "noreply@reva-alumnisphere.edu"
    text_body = (
        f"Hello,\n\n"
        f"Your 6-digit verification OTP for {label.lower()} on REVA AlumniSphere (SRN: {srn}) is:\n\n"
        f"    {otp}\n\n"
        f"This code expires in 10 minutes. If you did not request this, please ignore this email.\n\n"
        f"REVA University Alumni Association (RUAA)"
    )

    # 1. Prefer Brevo HTTPS REST API (port 443; compatible with Render free tier)
    if settings.BREVO_API_KEY and settings.BREVO_API_KEY.strip():
        html_body = (
            f"<div style='font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e5e7eb;border-radius:8px;'>"
            f"<h2 style='color:#1e293b;margin-top:0;'>REVA AlumniSphere &mdash; {label}</h2>"
            f"<p style='color:#334155;'>Hello,</p>"
            f"<p style='color:#334155;'>Your 6-digit verification OTP for {label.lower()} (SRN: <strong>{srn}</strong>) is:</p>"
            f"<div style='font-size:28px;font-weight:700;letter-spacing:6px;color:#e85d04;background:#fff7ed;border:1px solid #fed7aa;padding:12px 18px;border-radius:6px;text-align:center;margin:16px 0;'>{otp}</div>"
            f"<p style='color:#64748b;font-size:13px;'>This code expires in 10 minutes. If you did not request this, please ignore this email.</p>"
            f"<hr style='border:none;border-top:1px solid #e5e7eb;margin:16px 0;'/>"
            f"<p style='color:#64748b;font-size:12px;margin-bottom:0;'>REVA University Alumni Association (RUAA)</p>"
            f"</div>"
        )
        try:
            resp = httpx.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={
                    "api-key": settings.BREVO_API_KEY.strip(),
                    "Content-Type": "application/json",
                    "accept": "application/json",
                },
                json={
                    "sender": {"name": "REVA AlumniSphere", "email": sender_email},
                    "replyTo": {"email": sender_email, "name": "REVA AlumniSphere"},
                    "to": [{"email": to_email}],
                    "subject": subject,
                    "htmlContent": html_body,
                    "textContent": text_body,
                },
                timeout=10.0,
            )
            if resp.status_code >= 400:
                raise RuntimeError(f"Brevo API error {resp.status_code}: {resp.text}")
            return True
        except Exception as exc:
            print(f"\n[OTP EMAIL FALLBACK] Brevo delivery failed ({exc}). {label} OTP for SRN {srn} ({to_email}): {otp}\n")
            return False

    # 2. SMTP fallback when configured
    if not (settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD):
        print(f"\n[DEV OTP] REVA AlumniSphere {label} OTP for SRN {srn} ({to_email}): {otp}\n")
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender_email
    msg["To"] = to_email
    msg.set_content(text_body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        print(f"\n[OTP EMAIL FALLBACK] SMTP delivery failed ({exc}). {label} OTP for SRN {srn} ({to_email}): {otp}\n")
        return False


@router.post("/token")
@router.post("/admin/login", include_in_schema=False)
@limiter.limit("5/minute")
async def login_for_access_token(
    request: Request,
    db: Session = Depends(get_db)
):
    content_type = request.headers.get("content-type", "")
    username = None
    password = None

    if "application/json" in content_type:
        try:
            body = await request.json()
            username = body.get("username")
            password = body.get("password")
        except Exception:
            pass
    else:
        try:
            form = await request.form()
            username = form.get("username")
            password = form.get("password")
        except Exception:
            pass

    if not username or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username and password are required"
        )

    client_ip = get_client_ip(request)
    admin = db.query(AdministrativeUser).filter(
        or_(
            AdministrativeUser.username == username,
            AdministrativeUser.email == username
        )
    ).first()

    if not admin or not verify_password(password, admin.password_hash):
        try:
            record_audit_log(
                db,
                actor_id=str(username)[:64],
                actor_role="admin",
                action="ADMIN_LOGIN_FAILED",
                target_entity="administrative_users",
                target_id=admin.id if admin else None,
                details={"username": str(username)[:100]},
                ip_address=client_ip,
                commit=True,
            )
        except Exception:
            db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        access_token, refresh_token = _create_token_pair(
            db,
            user_id=f"admin:{admin.id}",
            subject=admin.id,
            expires_minutes=settings.ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES,
        )
        record_audit_log(
            db,
            actor_id=f"admin:{admin.id}",
            actor_role="admin",
            action="ADMIN_LOGIN_SUCCESS",
            target_entity="administrative_users",
            target_id=admin.id,
            details={"username": admin.username},
            ip_address=client_ip,
            admin_id=admin.id,
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


@router.post("/claim/initiate")
@limiter.limit("3/15minutes")
def initiate_alumni_claim(
    request: Request,
    payload: ClaimInitiateRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    srn = payload.srn.strip().upper()
    parsed_dob = parse_dob(payload.dob)
    if not srn or not parsed_dob:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid SRN and Date of Birth (YYYY-MM-DD or DD/MM/YYYY) are required."
        )

    alumnus = db.query(AlumniProfile).filter(func.upper(AlumniProfile.srn) == srn).first()
    if not alumnus:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No university record matches this SRN and Date of Birth."
        )

    if alumnus.is_claimed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This SRN profile is already claimed. Please sign in or use Forgot Password."
        )

    if not alumnus.dob or alumnus.dob != parsed_dob:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="SRN and Date of Birth do not match university records."
        )

    enforce_account_otp_rate_limit(f"claim:{srn}", max_attempts=3, window_seconds=900)

    target_email = _select_otp_email(alumnus, prefer_personal=payload.prefer_personal)
    if not target_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No registered email found for OTP delivery. Contact alumni@reva.edu.in."
        )

    otp = f"{random.randint(0, 999999):06d}"
    alumnus.claim_otp_hash = get_password_hash(otp)
    alumnus.claim_otp_expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    db.commit()

    email_configured = bool(
        (settings.BREVO_API_KEY and settings.BREVO_API_KEY.strip())
        or (settings.SMTP_HOST and settings.SMTP_HOST.strip())
    )
    if email_configured:
        background_tasks.add_task(_send_otp_email, target_email, srn, otp, "claim")
        email_sent = True
    else:
        email_sent = _send_otp_email(target_email, srn, otp, purpose="claim")
    masked = _mask_email(target_email)
    personal_clean = (alumnus.personal_email or "").strip()
    can_switch_to_personal = bool(personal_clean and personal_clean.lower() != target_email.lower())

    return {
        "message": (
            f"A 6-digit verification OTP has been dispatched to {masked}."
            if (email_sent or email_configured)
            else f"Verification OTP generated for {masked} (email provider not configured; inspect backend console in dev mode)."
        ),
        "masked_email": masked,
        "can_switch_to_personal": can_switch_to_personal,
        "dev_hint": False if email_configured else not email_sent,
        "expires_in_minutes": 10,
    }


@router.post("/claim/verify")
@router.post("/claim/complete", include_in_schema=False)
@limiter.limit("5/minute")
def verify_alumni_claim(
    request: Request,
    payload: ClaimVerifyRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    srn = payload.srn.strip().upper()
    otp = payload.otp.strip()
    password = payload.password

    if not srn or not otp or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SRN, 6-digit OTP, and password are required."
        )
    if len(password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long."
        )

    alumnus = db.query(AlumniProfile).filter(func.upper(AlumniProfile.srn) == srn).first()
    if not alumnus:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alumni record not found.")
    if alumnus.is_claimed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Profile is already claimed. Please sign in.")
    if not alumnus.claim_otp_hash or not alumnus.claim_otp_expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No active claim OTP found. Please initiate claim first.")

    expires_at = alumnus.claim_otp_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="OTP has expired. Please request a new code.")

    if not verify_password(otp, alumnus.claim_otp_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid 6-digit OTP.")

    try:
        alumnus.password_hash = get_password_hash(password)
        alumnus.is_claimed = True
        alumnus.show_personal_email = True
        alumnus.claim_otp_hash = None
        alumnus.claim_otp_expires_at = None
        db.flush()

        token, refresh_token = _create_token_pair(
            db,
            user_id=f"alumni:{alumnus.id}",
            subject=f"alumni:{alumnus.id}",
        )
        record_audit_log(
            db,
            actor_id=f"alumni:{alumnus.id}",
            actor_role="alumni",
            action="CLAIM_PROFILE_VERIFIED",
            target_entity="alumni_profiles",
            target_id=alumnus.id,
            details={"srn": alumnus.srn},
            ip_address=get_client_ip(request),
        )
        db.commit()
        db.refresh(alumnus)
        invalidate_alumni_caches()
    except Exception:
        db.rollback()
        raise

    alumni_name = alumnus.name or f"{alumnus.first_name} {alumnus.last_name}".strip()
    background_tasks.add_task(
        dispatch_signed_webhook,
        "alumni.claimed",
        {"alumni_id": alumnus.id, "srn": alumnus.srn, "name": alumni_name},
    )
    background_tasks.add_task(
        broadcast_notification,
        event_type="alumni.claimed",
        title="New Alumni Profile Claimed",
        message=f"{alumni_name} ({alumnus.srn or 'Alumni'}) verified their profile.",
        target_roles={"admin"},
        metadata={"alumni_id": alumnus.id, "srn": alumnus.srn},
    )

    return {
        "access_token": token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "alumni_id": alumnus.id,
        "srn": alumnus.srn,
        "is_claimed": bool(alumnus.is_claimed),
        "name": alumni_name,
        "first_name": alumnus.first_name,
        "last_name": alumnus.last_name,
        "email": alumnus.personal_email or alumnus.reva_email or alumnus.email,
    }


@router.post("/forgot-password/initiate")
@limiter.limit("3/15minutes")
def initiate_forgot_password(
    request: Request,
    payload: ForgotPasswordInitiateRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    identifier = payload.srn_or_email.strip().lower()
    parsed_dob = parse_dob(payload.dob)
    if not identifier or not parsed_dob:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SRN or registered email and Date of Birth are required."
        )

    alumnus = db.query(AlumniProfile).filter(
        or_(
            func.lower(AlumniProfile.srn) == identifier,
            func.lower(AlumniProfile.reva_email) == identifier,
            func.lower(AlumniProfile.personal_email) == identifier,
            func.lower(AlumniProfile.email) == identifier,
        )
    ).first()

    if not alumnus:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No claimed alumni account matches this SRN/email and Date of Birth."
        )

    if not alumnus.is_claimed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This profile has not been claimed yet. Please use Claim Profile instead."
        )

    if not alumnus.dob or alumnus.dob != parsed_dob:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="SRN/email and Date of Birth do not match university records."
        )

    enforce_account_otp_rate_limit(f"reset:{(alumnus.srn or identifier).upper()}", max_attempts=3, window_seconds=900)

    target_email = _select_otp_email(alumnus, prefer_personal=payload.prefer_personal)
    if not target_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No email address on file to deliver password reset OTP."
        )

    otp = f"{random.randint(0, 999999):06d}"
    alumnus.claim_otp_hash = get_password_hash(otp)
    alumnus.claim_otp_expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    db.commit()

    email_configured = bool(
        (settings.BREVO_API_KEY and settings.BREVO_API_KEY.strip())
        or (settings.SMTP_HOST and settings.SMTP_HOST.strip())
    )
    if email_configured:
        background_tasks.add_task(_send_otp_email, target_email, alumnus.srn or identifier.upper(), otp, "reset")
        email_sent = True
    else:
        email_sent = _send_otp_email(target_email, alumnus.srn or identifier.upper(), otp, purpose="reset")
    masked = _mask_email(target_email)
    personal_clean = (alumnus.personal_email or "").strip()
    can_switch_to_personal = bool(personal_clean and personal_clean.lower() != target_email.lower())

    return {
        "message": (
            "Password reset OTP sent"
            if (email_sent or email_configured)
            else f"Password reset OTP generated for {masked} (email provider not configured; inspect backend console in dev mode)."
        ),
        "masked_email": masked,
        "can_switch_to_personal": can_switch_to_personal,
        "srn": alumnus.srn or target_email,
        "dev_hint": False if email_configured else not email_sent,
    }


@router.post("/forgot-password/reset")
@limiter.limit("5/minute")
def reset_forgotten_password(
    request: Request,
    payload: ForgotPasswordResetRequest,
    db: Session = Depends(get_db)
):
    identifier = payload.srn.strip().lower()
    otp = payload.otp.strip()
    new_password = payload.new_password

    if not identifier or not otp or not new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SRN, 6-digit OTP, and new password are required."
        )
    if len(new_password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be at least 8 characters long."
        )

    alumnus = db.query(AlumniProfile).filter(
        or_(
            func.lower(AlumniProfile.srn) == identifier,
            func.lower(AlumniProfile.reva_email) == identifier,
            func.lower(AlumniProfile.personal_email) == identifier,
            func.lower(AlumniProfile.email) == identifier,
        )
    ).first()

    if not alumnus:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alumni account not found.")
    if not alumnus.is_claimed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Profile is not claimed yet.")
    if not alumnus.claim_otp_hash or not alumnus.claim_otp_expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No active password reset OTP. Please initiate reset first.")

    expires_at = alumnus.claim_otp_expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password reset OTP has expired. Request a new one.")

    if not verify_password(otp, alumnus.claim_otp_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid 6-digit OTP.")

    try:
        alumnus.password_hash = get_password_hash(new_password)
        alumnus.claim_otp_hash = None
        alumnus.claim_otp_expires_at = None
        db.query(RefreshToken).filter(
            RefreshToken.user_id == f"alumni:{alumnus.id}",
            RefreshToken.revoked == False,
        ).update({"revoked": True}, synchronize_session=False)
        token, refresh_token = _create_token_pair(
            db,
            user_id=f"alumni:{alumnus.id}",
            subject=f"alumni:{alumnus.id}",
        )
        record_audit_log(
            db,
            actor_id=f"alumni:{alumnus.id}",
            actor_role="alumni",
            action="PASSWORD_RESET_COMPLETED",
            target_entity="alumni_profiles",
            target_id=alumnus.id,
            details={"srn": alumnus.srn},
            ip_address=get_client_ip(request),
        )
        db.commit()
        db.refresh(alumnus)
        invalidate_alumni_caches()
    except Exception:
        db.rollback()
        raise

    return {
        "message": "Password reset successful.",
        "access_token": token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "alumni_id": alumnus.id,
        "srn": alumnus.srn,
        "name": alumnus.name or f"{alumnus.first_name} {alumnus.last_name}".strip(),
    }


@router.post("/alumni/login")
@router.post("/signin", include_in_schema=False)
@limiter.limit("5/minute")
async def login_alumni(
    request: Request,
    db: Session = Depends(get_db)
):
    try:
        body = await request.json()
    except Exception:
        body = {}

    identifier = (body.get("identifier") or body.get("email") or body.get("srn") or "").strip().lower()
    password = (body.get("password") or "").strip()

    if not identifier or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SRN or registered email and password are required"
        )

    alumnus = db.query(AlumniProfile).filter(
        or_(
            func.lower(AlumniProfile.srn) == identifier,
            func.lower(AlumniProfile.email) == identifier,
            func.lower(AlumniProfile.reva_email) == identifier,
            func.lower(AlumniProfile.personal_email) == identifier,
        )
    ).first()

    if not alumnus:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No alumni record found with this SRN or email address."
        )

    if not alumnus.is_claimed or not alumnus.password_hash:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Profile not claimed yet. Verify your SRN, Date of Birth, and OTP on the Claim Profile page."
        )

    if not verify_password(password, alumnus.password_hash):
        try:
            record_audit_log(
                db,
                actor_id=f"alumni:{alumnus.id}",
                actor_role="alumni",
                action="ALUMNI_LOGIN_FAILED",
                target_entity="alumni_profiles",
                target_id=alumnus.id,
                details={"srn": alumnus.srn},
                ip_address=get_client_ip(request),
                commit=True,
            )
        except Exception:
            db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password for this alumni account"
        )

    try:
        token, refresh_token = _create_token_pair(
            db,
            user_id=f"alumni:{alumnus.id}",
            subject=f"alumni:{alumnus.id}",
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    return {
        "access_token": token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "alumni_id": alumnus.id,
        "srn": alumnus.srn,
        "name": alumnus.name or f"{alumnus.first_name} {alumnus.last_name}".strip(),
        "first_name": alumnus.first_name,
        "last_name": alumnus.last_name,
        "email": alumnus.reva_email or alumnus.email
    }


@router.post("/refresh")
@limiter.limit("10/minute")
def rotate_refresh_token_endpoint(
    request: Request,
    payload: RefreshTokenRequest,
    db: Session = Depends(get_db),
):
    raw_token = (payload.refresh_token or request.cookies.get("refresh_token") or "").strip()
    if not raw_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token is required.")

    token_hash = hash_refresh_token(raw_token)
    rt = db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash).first()
    if not rt:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token.")

    # Reuse detection: revoked refresh token presented again -> revoke all active sessions for this user
    if rt.revoked:
        try:
            db.query(RefreshToken).filter(
                RefreshToken.user_id == rt.user_id,
                RefreshToken.revoked == False,
            ).update({"revoked": True}, synchronize_session=False)
            record_audit_log(
                db,
                actor_id=rt.user_id,
                actor_role=rt.user_id.split(":")[0] if ":" in rt.user_id else "user",
                action="REFRESH_TOKEN_REUSE_DETECTED",
                target_entity="refresh_tokens",
                target_id=rt.id,
                details={"user_id": rt.user_id},
                ip_address=get_client_ip(request),
            )
            db.commit()
        except Exception:
            db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token reuse detected. All sessions have been revoked.",
        )

    exp = rt.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > exp:
        rt.revoked = True
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired.")

    role = rt.user_id.split(":")[0] if ":" in rt.user_id else "admin"
    if role == "admin":
        raw_sub: str | int = rt.user_id.split(":")[1]
        ttl = settings.ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES
    else:
        raw_sub = rt.user_id
        ttl = settings.ACCESS_TOKEN_EXPIRE_MINUTES

    try:
        rt.revoked = True
        new_access, new_refresh = _create_token_pair(
            db,
            user_id=rt.user_id,
            subject=raw_sub,
            expires_minutes=ttl,
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    return {
        "access_token": new_access,
        "refresh_token": new_refresh,
        "token_type": "bearer",
        "role": role,
        "user_id": rt.user_id,
    }


@router.post("/logout")
@limiter.limit("15/minute")
def revoke_refresh_token_endpoint(
    request: Request,
    payload: LogoutRequest,
    db: Session = Depends(get_db),
):
    raw_token = (payload.refresh_token or request.cookies.get("refresh_token") or "").strip()
    if raw_token:
        token_hash = hash_refresh_token(raw_token)
        db.query(RefreshToken).filter(RefreshToken.token_hash == token_hash).update(
            {"revoked": True},
            synchronize_session=False,
        )
        db.commit()
    return {"message": "Session revoked cleanly."}


@router.get("/linkedin/status")
def linkedin_oauth_status():
    configured = bool(settings.LINKEDIN_CLIENT_ID and settings.LINKEDIN_CLIENT_SECRET)
    return {"oauth_configured": configured}


@router.get("/linkedin/connect")
def linkedin_oauth_connect(
    request: Request,
    alumni_id: int = Query(...),
    token: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    if not (settings.LINKEDIN_CLIENT_ID and settings.LINKEDIN_CLIENT_SECRET):
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="LinkedIn OpenID Connect OAuth is not configured on the server. Use LinkedIn URL + Profile Text sync instead.",
        )

    raw_token = token
    if not raw_token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            raw_token = auth_header.split(" ", 1)[1].strip()
    if not raw_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")

    try:
        decoded = jwt.decode(raw_token, settings.SECRET_KEY, algorithms=["HS256"])
        sub = str(decoded.get("sub", ""))
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session token.")

    if sub.startswith("alumni:"):
        try:
            owner_id = int(sub.split(":")[1])
        except (ValueError, IndexError):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid alumni session.")
        if owner_id != alumni_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You may only connect your own profile.")
    else:
        admin = db.query(AdministrativeUser).filter(AdministrativeUser.id == int(sub)).first()
        if not admin:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unauthorized.")

    redirect_uri = settings.LINKEDIN_REDIRECT_URI or str(request.url_for("linkedin_oauth_callback"))
    state_token = jwt.encode(
        {
            "alumni_id": alumni_id,
            "nonce": secrets.token_urlsafe(12),
            "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
        },
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    params = urlencode({
        "response_type": "code",
        "client_id": settings.LINKEDIN_CLIENT_ID,
        "redirect_uri": redirect_uri,
        "state": state_token,
        "scope": "openid profile email",
    })
    return RedirectResponse(url=f"https://www.linkedin.com/oauth/v2/authorization?{params}")


@router.get("/linkedin/callback", name="linkedin_oauth_callback")
async def linkedin_oauth_callback(
    request: Request,
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    frontend_base = settings.FRONTEND_URL.split(",")[0].strip().rstrip("/")
    if error or not code or not state:
        return RedirectResponse(url=f"{frontend_base}/signin?linkedin_error=cancelled")

    if not (settings.LINKEDIN_CLIENT_ID and settings.LINKEDIN_CLIENT_SECRET):
        return RedirectResponse(url=f"{frontend_base}/signin?linkedin_error=unconfigured")

    try:
        state_payload = jwt.decode(state, settings.SECRET_KEY, algorithms=["HS256"])
        alumni_id = int(state_payload["alumni_id"])
    except Exception:
        return RedirectResponse(url=f"{frontend_base}/signin?linkedin_error=invalid_state")

    alumnus = db.query(AlumniProfile).filter(AlumniProfile.id == alumni_id).first()
    if not alumnus:
        return RedirectResponse(url=f"{frontend_base}/alumni")

    redirect_uri = settings.LINKEDIN_REDIRECT_URI or str(request.url_for("linkedin_oauth_callback"))
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            token_res = await client.post(
                "https://www.linkedin.com/oauth/v2/accessToken",
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "redirect_uri": redirect_uri,
                    "client_id": settings.LINKEDIN_CLIENT_ID,
                    "client_secret": settings.LINKEDIN_CLIENT_SECRET,
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            if token_res.status_code != 200:
                return RedirectResponse(url=f"{frontend_base}/alumni/{alumni_id}/edit?linkedin=error")

            access_token = token_res.json().get("access_token")
            userinfo_res = await client.get(
                "https://api.linkedin.com/v2/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if userinfo_res.status_code != 200:
                return RedirectResponse(url=f"{frontend_base}/alumni/{alumni_id}/edit?linkedin=error")

            info = userinfo_res.json()
    except httpx.HTTPError:
        return RedirectResponse(url=f"{frontend_base}/alumni/{alumni_id}/edit?linkedin=error")

    if info.get("picture"):
        alumnus.avatar_url = info["picture"]
    if info.get("name") and not (alumnus.name or "").strip():
        alumnus.name = info["name"].strip()
    if info.get("email") and not alumnus.personal_email:
        alumnus.personal_email = info["email"].strip()
    alumnus.linkedin_last_synced_at = datetime.now(timezone.utc)
    db.commit()

    return RedirectResponse(url=f"{frontend_base}/alumni/{alumni_id}/edit?linkedin=synced")

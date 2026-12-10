import random
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from fastapi import APIRouter, Depends, HTTPException, status, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import or_, func

from app.database import get_db
from app.models import AdministrativeUser, AlumniProfile
from app.core.config import settings
from app.core.security import verify_password, create_access_token, get_password_hash
from app.services.importer import parse_dob

router = APIRouter()


class ClaimInitiateRequest(BaseModel):
    srn: str
    dob: str


class ClaimVerifyRequest(BaseModel):
    srn: str
    otp: str
    password: str


def _mask_email(email: str) -> str:
    if not email or "@" not in email:
        return "r***@reva.edu.in"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "***"
    else:
        masked_local = local[:2] + "*" * min(6, len(local) - 2)
    return f"{masked_local}@{domain}"


def _send_claim_otp_email(to_email: str, srn: str, otp: str) -> bool:
    if not (settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD):
        print(f"\n[DEV OTP] REVA AlumniSphere Claim OTP for SRN {srn} ({to_email}): {otp}\n")
        return False

    msg = EmailMessage()
    msg["Subject"] = "REVA AlumniSphere Profile Claim Verification OTP"
    msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
    msg["To"] = to_email
    msg.set_content(
        f"Hello,\n\n"
        f"Your 6-digit verification OTP to claim your REVA AlumniSphere profile (SRN: {srn}) is:\n\n"
        f"    {otp}\n\n"
        f"This code expires in 10 minutes. If you did not request this, please ignore this email.\n\n"
        f"REVA University Alumni Association (RUAA)"
    )

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
        server.starttls()
        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)
    return True


@router.post("/token")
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

    admin = db.query(AdministrativeUser).filter(
        or_(
            AdministrativeUser.username == username,
            AdministrativeUser.email == username
        )
    ).first()

    if not admin or not verify_password(password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(subject=admin.id)
    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


@router.post("/claim/initiate")
def initiate_alumni_claim(
    payload: ClaimInitiateRequest,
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
            detail="This profile has already been claimed. Please use Sign In."
        )

    if not alumnus.dob or alumnus.dob != parsed_dob:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="SRN and Date of Birth do not match university records."
        )

    target_email = alumnus.personal_email or alumnus.reva_email or alumnus.email
    if not target_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No registered email found for OTP delivery. Contact alumni@reva.edu.in."
        )

    otp = f"{random.randint(0, 999999):06d}"
    alumnus.claim_otp_hash = get_password_hash(otp)
    alumnus.claim_otp_expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    db.commit()

    email_sent = _send_claim_otp_email(target_email, srn, otp)
    masked = _mask_email(target_email)

    return {
        "message": f"A 6-digit verification OTP has been dispatched to {masked}." if email_sent else f"Verification OTP generated for {masked} (SMTP not configured; inspect backend console in dev mode).",
        "masked_email": masked,
        "dev_hint": not email_sent,
        "expires_in_minutes": 10,
    }


@router.post("/claim/verify")
def verify_alumni_claim(
    payload: ClaimVerifyRequest,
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

    alumnus.password_hash = get_password_hash(password)
    alumnus.is_claimed = True
    alumnus.claim_otp_hash = None
    alumnus.claim_otp_expires_at = None
    db.commit()
    db.refresh(alumnus)

    token = create_access_token(subject=f"alumni:{alumnus.id}")
    return {
        "access_token": token,
        "token_type": "bearer",
        "alumni_id": alumnus.id,
        "srn": alumnus.srn,
        "name": alumnus.name or f"{alumnus.first_name} {alumnus.last_name}".strip(),
        "first_name": alumnus.first_name,
        "last_name": alumnus.last_name,
        "email": alumnus.reva_email or alumnus.email,
    }


@router.post("/alumni/login")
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
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password for this alumni account"
        )

    token = create_access_token(subject=f"alumni:{alumnus.id}")
    return {
        "access_token": token,
        "token_type": "bearer",
        "alumni_id": alumnus.id,
        "srn": alumnus.srn,
        "name": alumnus.name or f"{alumnus.first_name} {alumnus.last_name}".strip(),
        "first_name": alumnus.first_name,
        "last_name": alumnus.last_name,
        "email": alumnus.reva_email or alumnus.email
    }

import logging
import os
import time
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text
from app.core.cache import app_cache
from app.core.config import settings
from app.core.rate_limit import limiter
from app.database import SessionLocal, engine

_APP_START_MONOTONIC = time.monotonic()
_REQ_LOGGER = logging.getLogger("rio.http")
SLOW_REQUEST_THRESHOLD_MS = 500.0
from app.services.cms_seed import ensure_cms_seeded
from app.api.endpoints import (
    importer,
    alumni,
    association,
    announcements,
    admin_alumni,
    admin_stats,
    auth,
    referrals,
    cms,
    notifications,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        db = SessionLocal()
        try:
            ensure_cms_seeded(db)
        finally:
            db.close()
    except Exception as exc:
        # Allow app startup even if migrations have not run yet (e.g., build/test environments)
        print(f"[CMS SEED WARNING] Skipping startup CMS seed: {exc}")
    yield


is_production = settings.ENVIRONMENT.strip().lower() == "production"

app = FastAPI(
    title="AlumniSphere API",
    description="Backend API for REVA AlumniSphere (RIO)",
    version="2.0.0",
    lifespan=lifespan,
    docs_url=None if is_production else "/docs",
    redoc_url=None if is_production else "/redoc",
    openapi_url=None if is_production else "/openapi.json",
)

app.state.limiter = limiter


async def _custom_rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={
            "detail": f"Rate limit exceeded ({exc.detail}). Please wait before retrying.",
            "error": "rate_limit_exceeded",
        },
        headers={"Retry-After": "60"},
    )


app.add_exception_handler(RateLimitExceeded, _custom_rate_limit_handler)

trusted_origins = [
    "https://revagrads.vercel.app",
    "http://localhost:3000",
]
for raw_group in (settings.FRONTEND_URL, settings.BACKEND_CORS_ORIGINS):
    for orig in raw_group.split(","):
        cleaned = orig.strip().rstrip("/")
        if cleaned and cleaned != "*" and cleaned not in trusted_origins:
            trusted_origins.append(cleaned)

app.add_middleware(
    CORSMiddleware,
    allow_origins=trusted_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_and_tracing_headers(request: Request, call_next):
    request_id = (request.headers.get("x-request-id") or "").strip()[:64] or uuid.uuid4().hex
    request.state.request_id = request_id
    start = time.perf_counter()

    response = await call_next(request)

    elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time-Ms"] = f"{elapsed_ms:.2f}"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    if elapsed_ms >= SLOW_REQUEST_THRESHOLD_MS:
        _REQ_LOGGER.warning(
            "[SLOW REQUEST] id=%s method=%s path=%s status=%s duration_ms=%.2f",
            request_id,
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
        )
    else:
        _REQ_LOGGER.info(
            "id=%s method=%s path=%s status=%s duration_ms=%.2f",
            request_id,
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
        )
    return response

os.makedirs(os.path.join("uploads", "avatars"), exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(auth.router, prefix="/auth", include_in_schema=False)
app.include_router(importer.router, prefix="/api/admin/importer", tags=["importer"])
app.include_router(admin_alumni.router, prefix="/api/admin/alumni", tags=["admin_alumni"])
app.include_router(admin_stats.router, prefix="/api/admin/stats", tags=["admin_stats"])
app.include_router(admin_stats.public_stats_router, prefix="/api/stats", tags=["stats"])
app.include_router(admin_stats.public_stats_router, prefix="/stats", include_in_schema=False)
app.include_router(alumni.router, prefix="/api/alumni", tags=["alumni"])
app.include_router(referrals.router, prefix="/api/referrals", tags=["referrals"])
app.include_router(referrals.router, prefix="/referrals", include_in_schema=False)
app.include_router(cms.router, prefix="/api/cms", tags=["cms"])
app.include_router(cms.admin_router, prefix="/api/admin/cms", tags=["admin_cms"])
app.include_router(cms.inquiries_admin_router, prefix="/api/admin/inquiries", tags=["admin_inquiries"])
app.include_router(association.router, prefix="/api/association", tags=["association"])
app.include_router(announcements.router, prefix="/api/announcements", tags=["announcements"])
app.include_router(notifications.ws_router, tags=["notifications"])


@app.get("/health")
@app.get("/api/health", include_in_schema=False)
def health_check():
    db_ok = False
    db_latency_ms = None
    db_start = time.perf_counter()
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
        db_latency_ms = round((time.perf_counter() - db_start) * 1000, 2)
    except Exception:
        db_ok = False
    finally:
        db.close()

    pool_telemetry = {"pool_class": type(engine.pool).__name__}
    for attr_name, label in (
        ("size", "pool_size"),
        ("checkedin", "idle_connections"),
        ("checkedout", "active_connections"),
        ("overflow", "overflow"),
    ):
        fn = getattr(engine.pool, attr_name, None)
        if callable(fn):
            try:
                pool_telemetry[label] = fn()
            except Exception:
                pass

    uptime_seconds = round(time.monotonic() - _APP_START_MONOTONIC, 2)
    status_text = "ok" if db_ok else "degraded"
    payload = {
        "status": status_text,
        "database": {
            "connected": db_ok,
            "latency_ms": db_latency_ms,
            "pool": pool_telemetry,
        },
        "cache": app_cache.stats(),
        "uptime_seconds": uptime_seconds,
    }
    return JSONResponse(status_code=200 if db_ok else 503, content=payload)

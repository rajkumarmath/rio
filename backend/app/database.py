import logging
import time
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, declarative_base
from app.core.config import settings

_db_logger = logging.getLogger("rio.db")
SLOW_QUERY_THRESHOLD_MS = 200.0

db_url = settings.DATABASE_URL.strip()
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+psycopg2://", 1)
elif db_url.startswith("postgresql://") and not db_url.startswith("postgresql+"):
    db_url = db_url.replace("postgresql://", "postgresql+psycopg2://", 1)

engine = create_engine(db_url, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


@event.listens_for(engine, "before_cursor_execute")
def _before_cursor_execute(conn, cursor, statement, parameters, context, executemany):
    conn.info.setdefault("_query_start_times", []).append(time.perf_counter())


@event.listens_for(engine, "after_cursor_execute")
def _after_cursor_execute(conn, cursor, statement, parameters, context, executemany):
    start_times = conn.info.get("_query_start_times")
    if not start_times:
        return
    start = start_times.pop()
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    if elapsed_ms >= SLOW_QUERY_THRESHOLD_MS:
        compact_sql = " ".join((statement or "").split())[:220]
        _db_logger.warning("[SLOW QUERY] %.2fms sql=%s", elapsed_ms, compact_sql)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

from collections import defaultdict, deque
import threading
import time
from typing import Deque, Dict
from fastapi import HTTPException, status
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

# Thread-safe sliding-window store keyed by normalized account identifier.
# Structured with an explicit store interface so it can swap to Redis if multi-worker scaling is added later.
_ACCOUNT_OTP_LOCK = threading.RLock()
_ACCOUNT_OTP_ATTEMPTS: Dict[str, Deque[float]] = defaultdict(deque)


def enforce_account_otp_rate_limit(
    account_key: str,
    *,
    max_attempts: int = 3,
    window_seconds: int = 900,
) -> None:
    """Enforce per-account sliding-window OTP throttling across IP rotations."""
    normalized = (account_key or "").strip().lower()
    if not normalized:
        return

    now = time.monotonic()
    cutoff = now - float(window_seconds)

    with _ACCOUNT_OTP_LOCK:
        bucket = _ACCOUNT_OTP_ATTEMPTS[normalized]
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

        if len(bucket) >= max_attempts:
            oldest = bucket[0]
            retry_after = max(1, int(window_seconds - (now - oldest)))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many OTP requests for this account. Please wait before retrying.",
                headers={"Retry-After": str(retry_after)},
            )

        bucket.append(now)


def clear_account_otp_rate_limit(account_key: str = "") -> None:
    with _ACCOUNT_OTP_LOCK:
        if account_key:
            _ACCOUNT_OTP_ATTEMPTS.pop(account_key.strip().lower(), None)
        else:
            _ACCOUNT_OTP_ATTEMPTS.clear()

import hashlib
import hmac
import json
from datetime import datetime, timezone
from typing import Any, Dict

import httpx

from app.core.config import settings


async def dispatch_signed_webhook(event_name: str, payload: Dict[str, Any]) -> bool:
    """
    Fire-and-forget HMAC-SHA256 signed webhook POST when WEBHOOK_URL is configured.
    Never raises on network/timeout errors so background tasks stay resilient.
    """
    webhook_url = (settings.WEBHOOK_URL or "").strip()
    if not webhook_url or not webhook_url.lower().startswith(("https://", "http://")):
        return False

    body_dict = {
        "event": event_name,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "data": payload,
    }
    body_bytes = json.dumps(body_dict, default=str, separators=(",", ":")).encode("utf-8")
    secret = (settings.WEBHOOK_SECRET or settings.SECRET_KEY).encode("utf-8")
    signature = hmac.new(secret, body_bytes, hashlib.sha256).hexdigest()

    headers = {
        "Content-Type": "application/json",
        "X-Webhook-Event": event_name,
        "X-Webhook-Signature": f"sha256={signature}",
        "User-Agent": "REVA-AlumniSphere-Webhook/2.0",
    }
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post(webhook_url, content=body_bytes, headers=headers)
            return resp.status_code < 400
    except Exception:
        return False

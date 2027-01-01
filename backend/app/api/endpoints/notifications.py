import asyncio
import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.core.security import decode_access_token

ws_router = APIRouter()


class NotificationConnectionManager:
    """In-memory WebSocket connection registry supporting role-targeted broadcasts on Render."""

    def __init__(self) -> None:
        self._connections: List[Tuple[WebSocket, str, str]] = []
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, role: str, user_id: str) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections.append((websocket, role, user_id))

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self._lock:
            self._connections = [conn for conn in self._connections if conn[0] is not websocket]

    async def broadcast(
        self,
        *,
        event_type: str,
        title: str,
        message: str,
        target_roles: Optional[Set[str]] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> int:
        payload = json.dumps(
            {
                "type": "notification",
                "event": event_type,
                "title": title,
                "message": message,
                "metadata": metadata or {},
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        )
        async with self._lock:
            targets = list(self._connections)

        delivered = 0
        stale: List[WebSocket] = []
        for ws, role, _user_id in targets:
            if target_roles and role not in target_roles:
                continue
            try:
                await ws.send_text(payload)
                delivered += 1
            except Exception:
                stale.append(ws)

        for ws in stale:
            await self.disconnect(ws)
        return delivered


manager = NotificationConnectionManager()


async def broadcast_notification(
    *,
    event_type: str,
    title: str,
    message: str,
    target_roles: Optional[Set[str]] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> None:
    try:
        await manager.broadcast(
            event_type=event_type,
            title=title,
            message=message,
            target_roles=target_roles,
            metadata=metadata,
        )
    except Exception:
        pass


def _authenticate_ws_token(raw_token: Optional[str]) -> Optional[Tuple[str, str]]:
    if not raw_token:
        return None
    token = raw_token.strip()
    if token.lower().startswith("bearer "):
        token = token[7:].strip()
    if not token:
        return None
    try:
        claims = decode_access_token(token)
        sub = str(claims.get("sub", "")).strip()
        if not sub:
            return None
        if sub.startswith("alumni:"):
            return ("alumni", sub)
        if sub.startswith("student:"):
            return ("student", sub)
        return ("admin", sub if sub.startswith("admin:") else f"admin:{sub}")
    except Exception:
        return None


@ws_router.websocket("/ws/notifications")
async def notifications_websocket(websocket: WebSocket):
    raw_token = (
        websocket.query_params.get("token")
        or websocket.headers.get("authorization")
        or websocket.cookies.get("admin_token")
    )
    auth = _authenticate_ws_token(raw_token)
    if not auth:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    role, user_id = auth
    await manager.connect(websocket, role, user_id)

    try:
        await websocket.send_text(
            json.dumps(
                {
                    "type": "connected",
                    "role": role,
                    "user_id": user_id,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
            )
        )
        while True:
            try:
                raw_msg = await asyncio.wait_for(websocket.receive_text(), timeout=30.0)
                text = (raw_msg or "").strip()
                if text == "ping":
                    await websocket.send_text(
                        json.dumps({"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()})
                    )
                else:
                    try:
                        parsed = json.loads(text)
                        if isinstance(parsed, dict) and parsed.get("type") == "ping":
                            await websocket.send_text(
                                json.dumps({"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()})
                            )
                    except Exception:
                        pass
            except asyncio.TimeoutError:
                await websocket.send_text(
                    json.dumps({"type": "ping", "timestamp": datetime.now(timezone.utc).isoformat()})
                )
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        await manager.disconnect(websocket)

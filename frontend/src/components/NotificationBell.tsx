"use client";

import { useState, useEffect, useRef } from "react";
import { API_BASE_URL } from "@/lib/api";

interface LiveNotification {
  id: string;
  event: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export default function NotificationBell() {
  const [authenticated, setAuthenticated] = useState(false);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<LiveNotification[]>([]);
  const [connected, setConnected] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelayMs = 2000;

    const cleanupSocket = () => {
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
      setConnected(false);
    };

    const connectWebSocket = async () => {
      if (!active) return;
      try {
        const res = await fetch("/api/session/ws-token", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          token?: string | null;
        };
        if (!active || !data.authenticated || !data.token) {
          setAuthenticated(false);
          return;
        }
        setAuthenticated(true);

        const wsBase = API_BASE_URL.replace(/^https:\/\//i, "wss://").replace(/^http:\/\//i, "ws://");
        const socketUrl = `${wsBase}/ws/notifications?token=${encodeURIComponent(data.token)}`;
        ws = new WebSocket(socketUrl);

        ws.onopen = () => {
          if (!active) return;
          setConnected(true);
          retryDelayMs = 2000;
          pingTimer = setInterval(() => {
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send("ping");
            }
          }, 25000);
        };

        ws.onmessage = (evt) => {
          if (!active) return;
          try {
            const payload = JSON.parse(String(evt.data || "{}")) as {
              type?: string;
              event?: string;
              title?: string;
              message?: string;
              timestamp?: string;
            };
            if (payload.type === "notification" && payload.title && payload.message) {
              setNotifications((prev) => [
                {
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  event: payload.event || "notification",
                  title: payload.title!,
                  message: payload.message!,
                  timestamp: payload.timestamp || new Date().toISOString(),
                  read: false,
                },
                ...prev.slice(0, 19),
              ]);
            }
          } catch {
            // ignore non-JSON frames
          }
        };

        ws.onclose = () => {
          cleanupSocket();
          if (active) {
            const waitMs = retryDelayMs;
            retryDelayMs = Math.min(30000, retryDelayMs * 2);
            reconnectTimer = setTimeout(() => {
              void connectWebSocket();
            }, waitMs);
          }
        };

        ws.onerror = () => {
          ws?.close();
        };
      } catch {
        if (active) {
          reconnectTimer = setTimeout(() => {
            void connectWebSocket();
          }, retryDelayMs);
        }
      }
    };

    void connectWebSocket();

    const handleAuthChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ loggedOut?: boolean }>).detail;
      if (detail?.loggedOut) {
        setAuthenticated(false);
        setNotifications([]);
        cleanupSocket();
      } else {
        cleanupSocket();
        void connectWebSocket();
      }
    };

    window.addEventListener("auth-changed", handleAuthChanged);
    return () => {
      active = false;
      window.removeEventListener("auth-changed", handleAuthChanged);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      cleanupSocket();
    };
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  if (!authenticated) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setNotifications((items) => items.map((n) => ({ ...n, read: true })));
      }
      return next;
    });
  };

  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Live notifications"
        title={connected ? "Live notifications connected" : "Reconnecting notifications..."}
        style={{
          position: "relative",
          padding: "0.45rem",
          borderRadius: "6px",
          border: "1px solid #e5e7eb",
          background: "#ffffff",
          color: "#1e293b",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span
            style={{
              position: "absolute",
              top: "-4px",
              right: "-4px",
              minWidth: "16px",
              height: "16px",
              padding: "0 4px",
              borderRadius: "4px",
              background: "#e85d04",
              color: "#ffffff",
              fontSize: "0.65rem",
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 8px)",
            width: "300px",
            background: "#ffffff",
            border: "1px solid #e5e7eb",
            borderRadius: "8px",
            boxShadow: "0 10px 25px rgba(15, 23, 42, 0.14)",
            zIndex: 9999,
            overflow: "hidden",
          }}
        >
          <div
            className="flex justify-between items-center"
            style={{ padding: "0.65rem 0.9rem", background: "#f8f9fa", borderBottom: "1px solid #e5e7eb" }}
          >
            <span className="text-xs font-semibold" style={{ color: "#1e293b" }}>
              Live Notifications {connected ? "(Live)" : "(Syncing)"}
            </span>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => setNotifications([])}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#e85d04",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Clear
              </button>
            )}
          </div>

          <div style={{ maxHeight: "280px", overflowY: "auto" }}>
            {notifications.length === 0 ? (
              <div className="text-xs text-center" style={{ padding: "1.25rem", color: "#64748b" }}>
                No new notifications yet.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: "0.7rem 0.9rem",
                    borderBottom: "1px solid #f1f5f9",
                  }}
                >
                  <div className="text-xs font-semibold" style={{ color: "#1e293b" }}>
                    {n.title}
                  </div>
                  <div className="text-xs mt-xs" style={{ color: "#475569" }}>
                    {n.message}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

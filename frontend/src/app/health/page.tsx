import type { Metadata } from "next";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/api";

export const instant = false;

export const metadata: Metadata = {
  title: "System Status",
  description:
    "Live service diagnostics for REVA AlumniSphere backend API, Neon PostgreSQL connection pool, and in-memory TTL response caching.",
  alternates: { canonical: "/health" },
};

interface HealthDiagnostics {
  status: string;
  database?: {
    connected?: boolean;
    latency_ms?: number | null;
    pool?: Record<string, string | number>;
  };
  cache?: {
    hits?: number;
    misses?: number;
    namespaces?: Record<string, { size: number; maxsize: number; ttl: number }>;
  };
  uptime_seconds?: number;
}

export default async function SystemHealthPage() {
  let health: HealthDiagnostics | null = null;
  let fetchError: string | null = null;

  try {
    const res = await fetch(`${API_BASE_URL}/health`, { cache: "no-store" });
    health = (await res.json()) as HealthDiagnostics;
  } catch (err: unknown) {
    fetchError = err instanceof Error ? err.message : "Backend health endpoint unreachable";
  }

  const isHealthy = health?.status === "ok" && Boolean(health?.database?.connected);

  return (
    <div className="container py-lg" style={{ maxWidth: "880px", margin: "0 auto" }}>
      <div
        className="card mb-lg"
        style={{
          padding: "2.25rem",
          background: "#1e293b",
          color: "#ffffff",
          border: "none",
          borderBottom: "4px solid #e85d04",
        }}
      >
        <div className="flex justify-between items-center" style={{ flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <span
              style={{
                display: "inline-block",
                padding: "0.25rem 0.7rem",
                borderRadius: "4px",
                background: isHealthy ? "#e85d04" : "#dc2626",
                color: "#ffffff",
                fontSize: "0.75rem",
                fontWeight: 700,
              }}
            >
              {isHealthy ? "SYSTEM OPERATIONAL" : "DEGRADED / CHECKING"}
            </span>
            <h1 style={{ fontSize: "2.1rem", marginTop: "0.6rem", color: "#ffffff" }}>
              Platform System Status
            </h1>
            <p className="text-sm mt-xs" style={{ color: "#cbd5e1" }}>
              Live database connectivity, pool telemetry, and API cache diagnostics for REVA AlumniSphere.
            </p>
          </div>
          <Link
            href="/"
            className="btn"
            style={{ background: "#ffffff", color: "#1e293b", border: "1px solid #ffffff" }}
          >
            &larr; Back to Home
          </Link>
        </div>
      </div>

      {fetchError && (
        <div
          className="card mb-md"
          style={{ background: "#fee2e2", border: "1px solid #dc2626", color: "#991b1b" }}
        >
          Unable to reach API health diagnostics: {fetchError}
        </div>
      )}

      {health && (
        <div className="grid grid-cols-2 gap-md" style={{ alignItems: "stretch" }}>
          <div className="card" style={{ borderTop: "3px solid #e85d04" }}>
            <h2 style={{ fontSize: "1.15rem", marginBottom: "0.85rem", color: "#1e293b" }}>
              Neon PostgreSQL &amp; Pool
            </h2>
            <div className="flex flex-col gap-xs text-sm">
              <div className="flex justify-between">
                <span className="text-secondary">Database Connected</span>
                <strong style={{ color: health.database?.connected ? "#1e293b" : "#dc2626" }}>
                  {health.database?.connected ? "Connected (SELECT 1)" : "Disconnected"}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-secondary">Query Latency</span>
                <strong>{health.database?.latency_ms ?? "N/A"} ms</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-secondary">Service Uptime</span>
                <strong>{health.uptime_seconds ?? 0} s</strong>
              </div>
              {health.database?.pool &&
                Object.entries(health.database.pool).map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <span className="text-secondary">{k}</span>
                    <strong>{String(v)}</strong>
                  </div>
                ))}
            </div>
          </div>

          <div className="card" style={{ borderTop: "3px solid #1e293b" }}>
            <h2 style={{ fontSize: "1.15rem", marginBottom: "0.85rem", color: "#1e293b" }}>
              Application TTL Cache
            </h2>
            <div className="flex flex-col gap-xs text-sm">
              <div className="flex justify-between">
                <span className="text-secondary">Total Cache Hits</span>
                <strong style={{ color: "#e85d04" }}>{health.cache?.hits ?? 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-secondary">Total Cache Misses</span>
                <strong>{health.cache?.misses ?? 0}</strong>
              </div>
              {health.cache?.namespaces &&
                Object.entries(health.cache.namespaces).map(([ns, info]) => (
                  <div key={ns} className="flex justify-between">
                    <span className="text-secondary">{ns}</span>
                    <strong>
                      {info.size} / {info.maxsize} ({info.ttl}s TTL)
                    </strong>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const RAW_API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

function isJwtExpired(token?: string): boolean {
  if (!token) return true;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf-8")) as { exp?: number };
    if (!payload.exp) return false;
    return payload.exp * 1000 <= Date.now() + 30_000;
  } catch {
    return false;
  }
}

export async function GET() {
  const cookieStore = await cookies();
  const headers = { "Cache-Control": "no-store" };

  const adminToken = cookieStore.get("admin_token")?.value;
  const adminRefresh = cookieStore.get("admin_refresh_token")?.value;
  if (adminToken) {
    if (!isJwtExpired(adminToken)) {
      return NextResponse.json({ authenticated: true, token: adminToken, role: "admin" }, { headers });
    }
    if (adminRefresh) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: adminRefresh }),
        });
        if (res.ok) {
          const data = await res.json();
          cookieStore.set("admin_token", data.access_token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24,
          });
          if (data.refresh_token) {
            cookieStore.set("admin_refresh_token", data.refresh_token, {
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
              path: "/",
              maxAge: 60 * 60 * 24 * 30,
            });
          }
          return NextResponse.json({ authenticated: true, token: data.access_token, role: "admin" }, { headers });
        }
      } catch {
        // ignore
      }
    }
  }

  const rawAlumni = cookieStore.get("alumni_session")?.value;
  if (rawAlumni) {
    try {
      const parsed = JSON.parse(rawAlumni) as { token?: string; refresh_token?: string };
      if (parsed.token && !isJwtExpired(parsed.token)) {
        return NextResponse.json({ authenticated: true, token: parsed.token, role: "alumni" }, { headers });
      }
      if (parsed.refresh_token) {
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: parsed.refresh_token }),
        });
        if (res.ok) {
          const data = await res.json();
          cookieStore.set(
            "alumni_session",
            JSON.stringify({
              ...parsed,
              token: data.access_token,
              refresh_token: data.refresh_token || parsed.refresh_token,
            }),
            {
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
              path: "/",
              maxAge: 60 * 60 * 24 * 30,
            }
          );
          return NextResponse.json({ authenticated: true, token: data.access_token, role: "alumni" }, { headers });
        }
      }
    } catch {
      // ignore
    }
  }

  return NextResponse.json({ authenticated: false, token: null, role: null }, { headers });
}

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const RAW_API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

export async function POST() {
  const cookieStore = await cookies();
  const adminRefresh = cookieStore.get("admin_refresh_token")?.value;
  const rawAlumni = cookieStore.get("alumni_session")?.value;

  if (adminRefresh) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: adminRefresh }),
      });
      if (!res.ok) {
        cookieStore.delete("admin_token");
        cookieStore.delete("admin_refresh_token");
        return NextResponse.json({ error: "Session expired" }, { status: 401 });
      }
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
      return NextResponse.json({ access_token: data.access_token, role: "admin" });
    } catch {
      return NextResponse.json({ error: "Failed to refresh session" }, { status: 500 });
    }
  }

  if (rawAlumni) {
    try {
      const parsed = JSON.parse(rawAlumni) as {
        alumni_id: number;
        srn?: string;
        email?: string;
        name?: string;
        first_name?: string;
        last_name?: string;
        token: string;
        refresh_token?: string;
      };
      if (!parsed.refresh_token) {
        return NextResponse.json({ error: "No refresh token available" }, { status: 401 });
      }
      const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: parsed.refresh_token }),
      });
      if (!res.ok) {
        cookieStore.delete("alumni_session");
        return NextResponse.json({ error: "Session expired" }, { status: 401 });
      }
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
      return NextResponse.json({ access_token: data.access_token, role: "alumni" });
    } catch {
      return NextResponse.json({ error: "Failed to refresh session" }, { status: 500 });
    }
  }

  return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
}

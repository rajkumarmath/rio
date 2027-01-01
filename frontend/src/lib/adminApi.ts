import { cookies } from "next/headers";
import {
  Alumni,
  AlumniPaginatedResponse,
  Announcement,
  AnnouncementPaginatedResponse,
  ApiError,
  PortalData,
} from "./api";

const RAW_API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

async function getAdminToken() {
  const cookieStore = await cookies();
  const tokenCookie = cookieStore.get("admin_token");
  return tokenCookie?.value;
}

async function tryRefreshAdminToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const refreshCookie = cookieStore.get("admin_refresh_token")?.value;
  if (!refreshCookie) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshCookie }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    return (data.access_token as string) || null;
  } catch {
    return null;
  }
}

export interface AdminStatsResponse {
  alumni_count: number;
  departments_count: number;
  batches_count: number;
  announcements_count: number;
}

export interface AdminAlumniFilters {
  page?: number;
  limit?: number;
  search?: string;
  program?: string;
  section?: string;
  placement_status?: string;
  claimed_status?: string;
}

export async function fetchAdminApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  let token = await getAdminToken();
  if (!token) {
    token = (await tryRefreshAdminToken()) ?? undefined;
  }
  if (!token) {
    throw new ApiError("Unauthorized", 401);
  }

  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${cleanEndpoint}`;
  try {
    let response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        ...options.headers,
      },
      cache: "no-store",
    });

    if (response.status === 401) {
      const refreshed = await tryRefreshAdminToken();
      if (refreshed) {
        response = await fetch(url, {
          ...options,
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${refreshed}`,
            ...options.headers,
          },
          cache: "no-store",
        });
      }
    }

    if (response.status === 401) {
      throw new ApiError("Session expired", 401);
    }

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new ApiError(errData.detail || `API Error: ${response.statusText}`, response.status);
    }

    if (response.status === 204) {
      return {} as T;
    }

    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(error instanceof Error ? error.message : "Network error", 500);
  }
}

export async function getAdminStats(): Promise<AdminStatsResponse> {
  return fetchAdminApi<AdminStatsResponse>("/api/admin/stats/");
}

export async function getAdminAlumni(filters: AdminAlumniFilters = {}): Promise<AlumniPaginatedResponse> {
  const sp = new URLSearchParams();
  sp.set("page", String(filters.page || 1));
  sp.set("limit", String(filters.limit || 25));
  if (filters.search) sp.set("search", filters.search);
  if (filters.program && filters.program !== "all") sp.set("program", filters.program);
  if (filters.section && filters.section !== "all") sp.set("section", filters.section);
  if (filters.placement_status && filters.placement_status !== "all") {
    sp.set("placement_status", filters.placement_status);
  }
  if (filters.claimed_status && filters.claimed_status !== "all") {
    sp.set("claimed_status", filters.claimed_status);
  }
  return fetchAdminApi<AlumniPaginatedResponse>(`/api/admin/alumni/?${sp.toString()}`);
}

export async function deleteAlumni(id: number): Promise<unknown> {
  return fetchAdminApi(`/api/alumni/${id}`, { method: "DELETE" });
}

export async function deleteAnnouncement(id: number): Promise<unknown> {
  return fetchAdminApi(`/api/announcements/${id}`, { method: "DELETE" });
}

export async function getAdminAlumniProfile(id: number): Promise<Alumni> {
  return fetchAdminApi<Alumni>(`/api/admin/alumni/${id}`);
}

export async function getAdminAnnouncements(page = 1, size = 20): Promise<AnnouncementPaginatedResponse> {
  return fetchAdminApi<AnnouncementPaginatedResponse>(`/api/announcements/admin/all?page=${page}&size=${size}`);
}

export async function getAdminAnnouncement(id: number): Promise<Announcement> {
  return fetchAdminApi<Announcement>(`/api/announcements/admin/${id}`);
}

export async function getAdminPortalData(): Promise<PortalData> {
  return fetchAdminApi<PortalData>("/api/admin/cms/portal-data");
}

export interface HelpdeskInquiry {
  id: number;
  full_name: string;
  email: string;
  srn?: string | null;
  topic: string;
  message: string;
  status: "open" | "resolved" | string;
  admin_notes?: string | null;
  created_at?: string | null;
}

export interface AdminInquiriesResponse {
  items: HelpdeskInquiry[];
  open_count: number;
  total: number;
}

export async function getAdminInquiries(status?: string): Promise<AdminInquiriesResponse> {
  const qs = status && status !== "all" ? `?status=${encodeURIComponent(status)}` : "";
  return fetchAdminApi<AdminInquiriesResponse>(`/api/admin/inquiries${qs}`);
}

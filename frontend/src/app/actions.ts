"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ReferralPost } from "@/lib/api";

const RAW_API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

export interface ActionState {
  error?: string | null;
  data?: unknown;
  success?: boolean;
  masked_email?: string;
  dev_hint?: boolean;
  message?: string;
  srn?: string;
}

export interface AlumniSessionData {
  alumni_id: number;
  srn?: string;
  email?: string;
  name?: string;
  first_name: string;
  last_name: string;
  token: string;
}

export async function login(_prevState: ActionState | null, formData: FormData): Promise<ActionState> {
  if (formData.get("_hp_security_check")) {
    return { error: "Security check rejected." };
  }

  const username = ((formData.get("username") as string) || "").trim();
  const password = ((formData.get("password") as string) || "").trim();

  if (!username || !password) {
    return { error: "Username and password required" };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ username, password }),
    });

    if (!res.ok) {
      return { error: "Invalid administrator credentials" };
    }

    const data = await res.json();
    const token = data.access_token;

    const cookieStore = await cookies();
    cookieStore.set("admin_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  } catch {
    return { error: "Network error during login" };
  }

  redirect("/admin");
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete("admin_token");
  redirect("/admin/login");
}

export async function initiateClaimAction(
  _prevState: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  if (formData.get("_hp_security_check")) {
    return { error: "Security check rejected." };
  }

  const srn = ((formData.get("srn") as string) || "").trim().toUpperCase();
  const dob = ((formData.get("dob") as string) || "").trim();

  if (!srn || !dob) {
    return { error: "Both SRN and Date of Birth are required." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/claim/initiate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ srn, dob }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.detail || "Unable to verify SRN and Date of Birth." };
    }
    return {
      success: true,
      srn,
      masked_email: data.masked_email,
      dev_hint: Boolean(data.dev_hint),
      message: data.message,
    };
  } catch {
    return { error: "Network error while initiating verification." };
  }
}

export async function verifyClaimAction(
  _prevState: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  const srn = ((formData.get("srn") as string) || "").trim().toUpperCase();
  const otp = ((formData.get("otp") as string) || "").trim();
  const password = ((formData.get("password") as string) || "").trim();
  const confirmPassword = ((formData.get("confirm_password") as string) || "").trim();

  if (!srn || !otp || !password) {
    return { error: "SRN, 6-digit OTP, and password are required." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters long." };
  }
  if (confirmPassword && password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  let targetUrl = "/alumni";
  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/claim/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ srn, otp, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.detail || "Invalid or expired OTP." };
    }

    const cookieStore = await cookies();
    cookieStore.set(
      "alumni_session",
      JSON.stringify({
        alumni_id: data.alumni_id,
        srn: data.srn,
        email: data.email,
        name: data.name,
        first_name: data.first_name,
        last_name: data.last_name,
        token: data.access_token,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      }
    );

    targetUrl = `/alumni/${data.alumni_id}/edit?claimed=1`;
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes("NEXT_REDIRECT")) throw err;
    return { error: "Network error during OTP verification." };
  }

  redirect(targetUrl);
}

export async function loginAlumni(_prevState: ActionState | null, formData: FormData): Promise<ActionState> {
  if (formData.get("_hp_security_check")) {
    return { error: "Security check rejected." };
  }

  const identifier = ((formData.get("identifier") || formData.get("email")) as string || "").trim();
  const password = ((formData.get("password") as string) || "").trim();
  const redirectTo = ((formData.get("redirect") as string) || "").trim();

  if (!identifier || !password) {
    return { error: "SRN or registered email and password are required." };
  }

  let targetUrl = "/alumni";

  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/alumni/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return { error: errData.detail || "Authentication failed. Please check your credentials." };
    }

    const data = await res.json();
    const cookieStore = await cookies();
    cookieStore.set(
      "alumni_session",
      JSON.stringify({
        alumni_id: data.alumni_id,
        srn: data.srn,
        email: data.email,
        name: data.name,
        first_name: data.first_name,
        last_name: data.last_name,
        token: data.access_token,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      }
    );

    targetUrl = redirectTo || `/alumni/${data.alumni_id}/edit`;
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes("NEXT_REDIRECT")) throw err;
    return { error: "Network error during alumni authentication." };
  }

  redirect(targetUrl);
}

export async function initiateForgotPasswordAction(
  _prevState: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  if (formData.get("_hp_security_check")) {
    return { error: "Security check rejected." };
  }

  const srn_or_email = ((formData.get("srn_or_email") as string) || "").trim();
  const dob = ((formData.get("dob") as string) || "").trim();

  if (!srn_or_email || !dob) {
    return { error: "SRN or registered email and Date of Birth are required." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/forgot-password/initiate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ srn_or_email, dob }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.detail || "No claimed account matched those university details." };
    }
    return {
      success: true,
      srn: data.srn || srn_or_email,
      masked_email: data.masked_email,
      dev_hint: Boolean(data.dev_hint),
      message: data.message,
    };
  } catch {
    return { error: "Network error while initiating password reset." };
  }
}

export async function resetForgottenPasswordAction(
  _prevState: ActionState | null,
  formData: FormData
): Promise<ActionState> {
  const srn = ((formData.get("srn") as string) || "").trim();
  const otp = ((formData.get("otp") as string) || "").trim();
  const new_password = ((formData.get("new_password") as string) || "").trim();
  const confirm_password = ((formData.get("confirm_password") as string) || "").trim();

  if (!srn || !otp || !new_password) {
    return { error: "SRN, 6-digit OTP, and new password are required." };
  }
  if (new_password.length < 8) {
    return { error: "New password must be at least 8 characters long." };
  }
  if (confirm_password && new_password !== confirm_password) {
    return { error: "Passwords do not match." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/forgot-password/reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ srn, otp, new_password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.detail || "Invalid or expired OTP." };
    }
  } catch {
    return { error: "Network error while resetting password." };
  }

  redirect("/signin?reset=1");
}

export async function bulkDeleteAllAlumniAction(confirmPhrase: string): Promise<{
  deleted_count?: number;
  error?: string;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/alumni/delete-all`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ confirm_phrase: confirmPhrase }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.detail || "Bulk delete failed." };
    }
    return { deleted_count: Number(data.deleted_count ?? 0) };
  } catch {
    return { error: "Network error during bulk delete." };
  }
}

export async function logoutAlumni() {
  const cookieStore = await cookies();
  cookieStore.delete("alumni_session");
  redirect("/signin");
}

export async function getAlumniSession(): Promise<AlumniSessionData | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("alumni_session")?.value;
  if (!sessionCookie) return null;
  try {
    return JSON.parse(sessionCookie) as AlumniSessionData;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<boolean> {
  const cookieStore = await cookies();
  return Boolean(cookieStore.get("admin_token")?.value);
}

export async function getActiveAuthToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  const adminToken = cookieStore.get("admin_token")?.value;
  if (adminToken) return adminToken;
  const alumniCookie = cookieStore.get("alumni_session")?.value;
  if (alumniCookie) {
    try {
      const parsed = JSON.parse(alumniCookie) as AlumniSessionData;
      return parsed.token;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function updateAlumniProfileAction(
  alumniId: number,
  data: Record<string, unknown>
): Promise<{ success?: boolean; data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const alumniSessionCookie = cookieStore.get("alumni_session")?.value;
  const adminToken = cookieStore.get("admin_token")?.value;

  let token: string | null = null;

  if (adminToken) {
    token = adminToken;
  } else if (alumniSessionCookie) {
    try {
      const parsed = JSON.parse(alumniSessionCookie) as AlumniSessionData;
      if (Number(parsed.alumni_id) === Number(alumniId) && parsed.token) {
        token = parsed.token;
      }
    } catch {
      // invalid cookie format
    }
  }

  if (!token) {
    return {
      error: "Unauthorized: Sign in with your verified alumni account or administrator credentials to update this profile.",
    };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/alumni/${alumniId}/profile`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    const resData = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: resData.detail || "Failed to update profile." };
    }
    return { success: true, data: resData };
  } catch {
    return { error: "Network error during profile update." };
  }
}

export async function createReferralAction(payload: {
  company: string;
  role_title: string;
  job_type: string;
  apply_link_or_email: string;
  description: string;
}): Promise<{ data?: ReferralPost; error?: string }> {
  const session = await getAlumniSession();
  if (!session?.token) {
    return { error: "Please sign in as a verified alumnus to post a referral." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/referrals/`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${session.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.detail || "Failed to post referral." };
    }
    return { data: data as ReferralPost };
  } catch {
    return { error: "Network error while creating referral." };
  }
}

export async function toggleReferralAction(
  referralId: number,
  is_active: boolean
): Promise<{ data?: ReferralPost; error?: string }> {
  const token = await getActiveAuthToken();
  if (!token) return { error: "Unauthorized" };
  try {
    const res = await fetch(`${API_BASE_URL}/api/referrals/${referralId}`, {
      method: "PATCH",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ is_active }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to update referral." };
    return { data: data as ReferralPost };
  } catch {
    return { error: "Network error." };
  }
}

export async function deleteAlumniAction(id: number) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/alumni/${id}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete alumni" };
  } catch {
    return { error: "Network error" };
  }
}

export async function deleteAnnouncementAction(id: number) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/announcements/${id}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete announcement" };
  } catch {
    return { error: "Network error" };
  }
}

export async function importPreviewAction(formData: FormData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/importer/preview`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) return { error: data.detail || "Failed to preview import" };
    return { data };
  } catch {
    return { error: "Network error" };
  }
}

// --- Admin CMS Actions ---

export async function saveCmsSectionAction(
  sectionKey: string,
  title: string,
  content_json: Record<string, unknown>
): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/sections/${encodeURIComponent(sectionKey)}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, content_json }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to save section content" };
    return { data };
  } catch {
    return { error: "Network error while saving CMS section" };
  }
}

export async function createCampusEventAction(payload: {
  title: string;
  event_date: string;
  category: string;
  summary: string;
  report_url?: string | null;
  is_published: boolean;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to create event" };
    return { data };
  } catch {
    return { error: "Network error while creating event" };
  }
}

export async function deleteCampusEventAction(eventId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events/${eventId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete event" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting event" };
  }
}

export async function createConversationAction(payload: {
  author_name: string;
  batch_and_degree: string;
  quote: string;
  is_featured: boolean;
  display_order: number;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to add alumni conversation" };
    return { data };
  } catch {
    return { error: "Network error while adding conversation" };
  }
}

export async function deleteConversationAction(convId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations/${convId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete conversation" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting conversation" };
  }
}


export async function importExecuteAction(payload: {
  file_id: string;
  mapping?: Record<string, string | null> | null;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/importer/import`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.detail || "Failed to execute import" };
    return { data };
  } catch {
    return { error: "Network error" };
  }
}

// --- Admin CMS Actions ---

export async function saveCmsSectionAction(
  sectionKey: string,
  title: string,
  content_json: Record<string, unknown>
): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/sections/${encodeURIComponent(sectionKey)}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, content_json }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to save section content" };
    return { data };
  } catch {
    return { error: "Network error while saving CMS section" };
  }
}

export async function createCampusEventAction(payload: {
  title: string;
  event_date: string;
  category: string;
  summary: string;
  report_url?: string | null;
  is_published: boolean;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to create event" };
    return { data };
  } catch {
    return { error: "Network error while creating event" };
  }
}

export async function deleteCampusEventAction(eventId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events/${eventId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete event" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting event" };
  }
}

export async function createConversationAction(payload: {
  author_name: string;
  batch_and_degree: string;
  quote: string;
  is_featured: boolean;
  display_order: number;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to add alumni conversation" };
    return { data };
  } catch {
    return { error: "Network error while adding conversation" };
  }
}

export async function deleteConversationAction(convId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations/${convId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete conversation" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting conversation" };
  }
}


export async function createAlumniAction(formData: FormData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/alumni/`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        srn: formData.get("srn") || null,
        first_name: formData.get("first_name"),
        last_name: formData.get("last_name"),
        email: formData.get("email"),
        phone: formData.get("phone") || null,
        location: formData.get("location") || null,
        company: formData.get("company") || null,
        program: formData.get("program") || null,
        section: formData.get("section") || null,
        bio: formData.get("bio") || null,
        linkedin_url: formData.get("linkedin_url") || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.detail || "Failed to create alumni" };
    return { data };
  } catch {
    return { error: "Network error" };
  }
}

// --- Admin CMS Actions ---

export async function saveCmsSectionAction(
  sectionKey: string,
  title: string,
  content_json: Record<string, unknown>
): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/sections/${encodeURIComponent(sectionKey)}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, content_json }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to save section content" };
    return { data };
  } catch {
    return { error: "Network error while saving CMS section" };
  }
}

export async function createCampusEventAction(payload: {
  title: string;
  event_date: string;
  category: string;
  summary: string;
  report_url?: string | null;
  is_published: boolean;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to create event" };
    return { data };
  } catch {
    return { error: "Network error while creating event" };
  }
}

export async function deleteCampusEventAction(eventId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events/${eventId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete event" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting event" };
  }
}

export async function createConversationAction(payload: {
  author_name: string;
  batch_and_degree: string;
  quote: string;
  is_featured: boolean;
  display_order: number;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to add alumni conversation" };
    return { data };
  } catch {
    return { error: "Network error while adding conversation" };
  }
}

export async function deleteConversationAction(convId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations/${convId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete conversation" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting conversation" };
  }
}


export async function createAnnouncementAction(formData: FormData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/announcements/`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: formData.get("title"),
        content: formData.get("content"),
        is_published: formData.get("is_published") === "on",
      }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.detail || "Failed to create announcement" };
    return { data };
  } catch {
    return { error: "Network error" };
  }
}

// --- Admin CMS Actions ---

export async function saveCmsSectionAction(
  sectionKey: string,
  title: string,
  content_json: Record<string, unknown>
): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/sections/${encodeURIComponent(sectionKey)}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, content_json }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to save section content" };
    return { data };
  } catch {
    return { error: "Network error while saving CMS section" };
  }
}

export async function createCampusEventAction(payload: {
  title: string;
  event_date: string;
  category: string;
  summary: string;
  report_url?: string | null;
  is_published: boolean;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to create event" };
    return { data };
  } catch {
    return { error: "Network error while creating event" };
  }
}

export async function deleteCampusEventAction(eventId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events/${eventId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete event" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting event" };
  }
}

export async function createConversationAction(payload: {
  author_name: string;
  batch_and_degree: string;
  quote: string;
  is_featured: boolean;
  display_order: number;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to add alumni conversation" };
    return { data };
  } catch {
    return { error: "Network error while adding conversation" };
  }
}

export async function deleteConversationAction(convId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations/${convId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete conversation" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting conversation" };
  }
}


export async function editAlumniAction(id: number, formData: FormData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/alumni/${id}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        srn: formData.get("srn") || null,
        first_name: formData.get("first_name"),
        last_name: formData.get("last_name"),
        email: formData.get("email"),
        phone: formData.get("phone") || null,
        location: formData.get("location") || null,
        company: formData.get("company") || null,
        program: formData.get("program") || null,
        section: formData.get("section") || null,
        bio: formData.get("bio") || null,
        linkedin_url: formData.get("linkedin_url") || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.detail || "Failed to update alumni" };
    return { data };
  } catch {
    return { error: "Network error" };
  }
}

// --- Admin CMS Actions ---

export async function saveCmsSectionAction(
  sectionKey: string,
  title: string,
  content_json: Record<string, unknown>
): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/sections/${encodeURIComponent(sectionKey)}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, content_json }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to save section content" };
    return { data };
  } catch {
    return { error: "Network error while saving CMS section" };
  }
}

export async function createCampusEventAction(payload: {
  title: string;
  event_date: string;
  category: string;
  summary: string;
  report_url?: string | null;
  is_published: boolean;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to create event" };
    return { data };
  } catch {
    return { error: "Network error while creating event" };
  }
}

export async function deleteCampusEventAction(eventId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events/${eventId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete event" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting event" };
  }
}

export async function createConversationAction(payload: {
  author_name: string;
  batch_and_degree: string;
  quote: string;
  is_featured: boolean;
  display_order: number;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to add alumni conversation" };
    return { data };
  } catch {
    return { error: "Network error while adding conversation" };
  }
}

export async function deleteConversationAction(convId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations/${convId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete conversation" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting conversation" };
  }
}


export async function editAnnouncementAction(id: number, formData: FormData) {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/announcements/${id}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: formData.get("title"),
        content: formData.get("content"),
        is_published: formData.get("is_published") === "on",
      }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.detail || "Failed to update announcement" };
    return { data };
  } catch {
    return { error: "Network error" };
  }
}


// --- Admin CMS Actions ---

export async function saveCmsSectionAction(
  sectionKey: string,
  title: string,
  content_json: Record<string, unknown>
): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/sections/${encodeURIComponent(sectionKey)}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, content_json }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to save section content" };
    return { data };
  } catch {
    return { error: "Network error while saving CMS section" };
  }
}

export async function createCampusEventAction(payload: {
  title: string;
  event_date: string;
  category: string;
  summary: string;
  report_url?: string | null;
  is_published: boolean;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to create event" };
    return { data };
  } catch {
    return { error: "Network error while creating event" };
  }
}

export async function deleteCampusEventAction(eventId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events/${eventId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete event" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting event" };
  }
}

export async function createConversationAction(payload: {
  author_name: string;
  batch_and_degree: string;
  quote: string;
  is_featured: boolean;
  display_order: number;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to add alumni conversation" };
    return { data };
  } catch {
    return { error: "Network error while adding conversation" };
  }
}

export async function deleteConversationAction(convId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations/${convId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete conversation" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting conversation" };
  }
}

// --- Admin CMS Actions ---

export async function saveCmsSectionAction(
  sectionKey: string,
  title: string,
  content_json: Record<string, unknown>
): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/sections/${encodeURIComponent(sectionKey)}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, content_json }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to save section content" };
    return { data };
  } catch {
    return { error: "Network error while saving CMS section" };
  }
}

export async function createCampusEventAction(payload: {
  title: string;
  event_date: string;
  category: string;
  summary: string;
  report_url?: string | null;
  is_published: boolean;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to create event" };
    return { data };
  } catch {
    return { error: "Network error while creating event" };
  }
}

export async function deleteCampusEventAction(eventId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/events/${eventId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete event" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting event" };
  }
}

export async function createConversationAction(payload: {
  author_name: string;
  batch_and_degree: string;
  quote: string;
  is_featured: boolean;
  display_order: number;
}): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to add alumni conversation" };
    return { data };
  } catch {
    return { error: "Network error while adding conversation" };
  }
}

export async function deleteConversationAction(convId: number): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/cms/conversations/${convId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete conversation" };
    return { success: true };
  } catch {
    return { error: "Network error while deleting conversation" };
  }
}

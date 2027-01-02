"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ReferralPost } from "@/lib/api";

const RAW_API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

export interface ActionState {
  error?: string | null;
  data?: unknown;
  success?: boolean;
  masked_email?: string;
  can_switch_to_personal?: boolean;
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
  refresh_token?: string;
}

function isJwtExpiredOrExpiring(token?: string, bufferSeconds = 30): boolean {
  if (!token) return true;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf-8")) as { exp?: number };
    if (!payload.exp) return false;
    return payload.exp * 1000 <= Date.now() + bufferSeconds * 1000;
  } catch {
    return false;
  }
}

async function _revokeBackendRefreshToken(rawToken?: string | null) {
  if (!rawToken) return;
  try {
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: rawToken }),
    });
  } catch {
    // Best-effort revocation
  }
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
    cookieStore.delete("alumni_session");
    cookieStore.set("admin_token", token, {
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
  } catch {
    return { error: "Network error during login" };
  }

  redirect("/admin");
}

export async function logout() {
  const cookieStore = await cookies();
  await _revokeBackendRefreshToken(cookieStore.get("admin_refresh_token")?.value);
  cookieStore.delete("admin_token");
  cookieStore.delete("admin_refresh_token");
  redirect("/login?portal=admin");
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
  const preferPersonal = formData.get("prefer_personal") === "1";

  if (!srn || !dob) {
    return { error: "Both SRN and Date of Birth are required." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/claim/initiate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ srn, dob, prefer_personal: preferPersonal }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.detail || "Unable to verify SRN and Date of Birth." };
    }
    return {
      success: true,
      srn,
      masked_email: data.masked_email,
      can_switch_to_personal: Boolean(data.can_switch_to_personal),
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
    cookieStore.delete("admin_token");
    cookieStore.delete("admin_refresh_token");
    cookieStore.set(
      "alumni_session",
      JSON.stringify({
        role: "alumni",
        alumni_id: data.alumni_id,
        srn: data.srn,
        email: data.email,
        name: data.name,
        first_name: data.first_name,
        last_name: data.last_name,
        token: data.access_token,
        refresh_token: data.refresh_token,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      }
    );

    revalidatePath("/alumni");
    revalidatePath(`/alumni/${data.alumni_id}`);
    revalidatePath("/");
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
    cookieStore.delete("admin_token");
    cookieStore.delete("admin_refresh_token");
    cookieStore.set(
      "alumni_session",
      JSON.stringify({
        role: "alumni",
        alumni_id: data.alumni_id,
        srn: data.srn,
        email: data.email,
        name: data.name,
        first_name: data.first_name,
        last_name: data.last_name,
        token: data.access_token,
        refresh_token: data.refresh_token,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      }
    );

    const safeRedirect = redirectTo && !redirectTo.startsWith("/admin") ? redirectTo : `/alumni/${data.alumni_id}/edit`;
    targetUrl = safeRedirect;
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
  const preferPersonal = formData.get("prefer_personal") === "1";

  if (!srn_or_email || !dob) {
    return { error: "SRN or registered email and Date of Birth are required." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/auth/forgot-password/initiate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ srn_or_email, dob, prefer_personal: preferPersonal }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.detail || "No claimed account matched those university details." };
    }
    return {
      success: true,
      srn: data.srn || srn_or_email,
      masked_email: data.masked_email,
      can_switch_to_personal: Boolean(data.can_switch_to_personal),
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

  redirect("/login?reset=1");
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

export async function logoutAlumni(redirectTo: string = "/login") {
  const cookieStore = await cookies();
  const rawAlumni = cookieStore.get("alumni_session")?.value;
  if (rawAlumni) {
    try {
      const parsed = JSON.parse(rawAlumni) as AlumniSessionData;
      await _revokeBackendRefreshToken(parsed.refresh_token);
    } catch {
      // ignore
    }
  }
  cookieStore.delete("alumni_session");
  revalidatePath("/alumni");
  revalidatePath("/");
  redirect(redirectTo);
}

export async function logoutAlumniAsVisitorAction() {
  const cookieStore = await cookies();
  const rawAlumni = cookieStore.get("alumni_session")?.value;
  if (rawAlumni) {
    try {
      const parsed = JSON.parse(rawAlumni) as AlumniSessionData;
      await _revokeBackendRefreshToken(parsed.refresh_token);
    } catch {
      // ignore
    }
  }
  await _revokeBackendRefreshToken(cookieStore.get("admin_refresh_token")?.value);
  cookieStore.delete("alumni_session");
  cookieStore.delete("admin_token");
  cookieStore.delete("admin_refresh_token");
  cookieStore.delete("access_token");
  cookieStore.delete("alumni_token");
  revalidatePath("/", "layout");
  revalidatePath("/alumni");
  revalidatePath("/");
  redirect("/");
}

export async function clearAuthCookiesAction(): Promise<{ ok: boolean }> {
  const cookieStore = await cookies();
  const rawAlumni = cookieStore.get("alumni_session")?.value;
  if (rawAlumni) {
    try {
      const parsed = JSON.parse(rawAlumni) as AlumniSessionData;
      await _revokeBackendRefreshToken(parsed.refresh_token);
    } catch {
      // ignore
    }
  }
  await _revokeBackendRefreshToken(cookieStore.get("admin_refresh_token")?.value);
  cookieStore.delete("alumni_session");
  cookieStore.delete("admin_token");
  cookieStore.delete("admin_refresh_token");
  cookieStore.delete("access_token");
  cookieStore.delete("alumni_token");
  revalidatePath("/", "layout");
  revalidatePath("/alumni");
  revalidatePath("/");
  return { ok: true };
}

export async function revalidateAlumniPathsAction(alumniId: number): Promise<void> {
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/alumni");
  revalidatePath(`/alumni/${alumniId}`);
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

async function _resolveOwnerOrAdminToken(alumniId: number): Promise<string | null> {
  const cookieStore = await cookies();
  const alumniSessionCookie = cookieStore.get("alumni_session")?.value;
  const adminToken = cookieStore.get("admin_token")?.value;

  if (adminToken) {
    if (!isJwtExpiredOrExpiring(adminToken)) return adminToken;
    const adminRefresh = cookieStore.get("admin_refresh_token")?.value;
    if (adminRefresh) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: adminRefresh }),
        });
        if (res.ok) {
          const rotated = await res.json();
          cookieStore.set("admin_token", rotated.access_token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24,
          });
          if (rotated.refresh_token) {
            cookieStore.set("admin_refresh_token", rotated.refresh_token, {
              httpOnly: true,
              secure: process.env.NODE_ENV === "production",
              sameSite: "lax",
              path: "/",
              maxAge: 60 * 60 * 24 * 30,
            });
          }
          return rotated.access_token;
        }
      } catch {
        // fall through
      }
    }
    return adminToken;
  }
  if (alumniSessionCookie) {
    try {
      const parsed = JSON.parse(alumniSessionCookie) as AlumniSessionData;
      if (Number(parsed.alumni_id) === Number(alumniId) && parsed.token) {
        if (!isJwtExpiredOrExpiring(parsed.token) || !parsed.refresh_token) {
          return parsed.token;
        }
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: parsed.refresh_token }),
        });
        if (res.ok) {
          const rotated = await res.json();
          const updatedSession: AlumniSessionData = {
            ...parsed,
            token: rotated.access_token,
            refresh_token: rotated.refresh_token || parsed.refresh_token,
          };
          cookieStore.set("alumni_session", JSON.stringify(updatedSession), {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24 * 30,
          });
          return rotated.access_token;
        }
        return parsed.token;
      }
    } catch {
      // invalid cookie format
    }
  }
  return null;
}

export async function updateAlumniProfileAction(
  alumniId: number,
  data: Record<string, unknown>
): Promise<{ success?: boolean; data?: unknown; error?: string }> {
  const token = await _resolveOwnerOrAdminToken(alumniId);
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
    revalidatePath("/alumni");
    revalidatePath(`/alumni/${alumniId}`);
    return { success: true, data: resData };
  } catch {
    return { error: "Network error during profile update." };
  }
}

export async function syncAlumniGitHubAction(
  alumniId: number,
  payload: { github_url_or_username: string; overwrite_existing?: boolean }
): Promise<{ success?: boolean; data?: unknown; error?: string }> {
  const token = await _resolveOwnerOrAdminToken(alumniId);
  if (!token) {
    return { error: "Unauthorized: Sign in to sync GitHub details." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/alumni/${alumniId}/sync-github`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        github_url_or_username: payload.github_url_or_username,
        overwrite_existing: Boolean(payload.overwrite_existing),
      }),
    });

    const resData = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: resData.detail || "Failed to fetch GitHub profile." };
    }
    return { success: true, data: resData };
  } catch {
    return { error: "Network error while contacting GitHub sync service." };
  }
}

export async function syncAlumniLinkedInAction(
  alumniId: number,
  payload: { linkedin_url: string; profile_text_or_headline?: string; overwrite_existing?: boolean }
): Promise<{ success?: boolean; data?: unknown; error?: string }> {
  const token = await _resolveOwnerOrAdminToken(alumniId);
  if (!token) {
    return { error: "Unauthorized: Sign in to sync LinkedIn details." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/alumni/${alumniId}/sync-linkedin`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        linkedin_url: payload.linkedin_url,
        profile_text_or_headline: payload.profile_text_or_headline || null,
        overwrite_existing: Boolean(payload.overwrite_existing),
      }),
    });

    const resData = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: resData.detail || "Failed to sync LinkedIn details." };
    }
    return { success: true, data: resData };
  } catch {
    return { error: "Network error while syncing LinkedIn details." };
  }
}

export async function previewGitHubAdminAction(
  githubInput: string
): Promise<{ data?: Record<string, unknown>; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(
      `${API_BASE_URL}/api/admin/alumni/preview-github?github=${encodeURIComponent(githubInput)}`,
      {
        headers: { "Authorization": `Bearer ${token}` },
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to fetch GitHub preview." };
    return { data };
  } catch {
    return { error: "Network error fetching GitHub preview." };
  }
}

export async function uploadAlumniAvatarAction(
  alumniId: number,
  formData: FormData
): Promise<{ success?: boolean; data?: unknown; error?: string }> {
  const token = await _resolveOwnerOrAdminToken(alumniId);
  if (!token) {
    return { error: "Unauthorized: Sign in to upload a profile photo." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/alumni/${alumniId}/avatar`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` },
      body: formData,
    });
    const resData = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: resData.detail || "Failed to upload profile photo." };
    }
    return { success: true, data: resData };
  } catch {
    return { error: "Network error uploading profile photo." };
  }
}

export async function deleteAlumniAvatarAction(
  alumniId: number
): Promise<{ success?: boolean; data?: unknown; error?: string }> {
  const token = await _resolveOwnerOrAdminToken(alumniId);
  if (!token) {
    return { error: "Unauthorized" };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/alumni/${alumniId}/avatar`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    const resData = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: resData.detail || "Failed to remove profile photo." };
    }
    return { success: true, data: resData };
  } catch {
    return { error: "Network error removing profile photo." };
  }
}

export async function fetchAlumniLinkedInAction(
  alumniId: number,
  payload: { linkedin_url: string; fallback_text?: string; overwrite_existing?: boolean }
): Promise<{
  status?: string;
  message?: string;
  linkedin_url?: string;
  job_role?: string | null;
  company?: string | null;
  city?: string | null;
  bio?: string | null;
  personal_email?: string | null;
  extracted_gmail?: string | null;
  profile?: unknown;
  error?: string;
}> {
  const token = await _resolveOwnerOrAdminToken(alumniId);
  if (!token) {
    return { error: "Unauthorized: Sign in to fetch LinkedIn details." };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/alumni/${alumniId}/fetch-linkedin`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        linkedin_url: payload.linkedin_url,
        fallback_text: payload.fallback_text || null,
        overwrite_existing: Boolean(payload.overwrite_existing),
      }),
    });
    const resData = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: resData.detail || "Failed to fetch LinkedIn profile data." };
    }
    return resData;
  } catch {
    return { error: "Network error while fetching LinkedIn details." };
  }
}

export async function fetchLinkedInPreviewAdminAction(payload: {
  linkedin_url: string;
  fallback_text?: string;
}): Promise<{ data?: Record<string, unknown>; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/alumni/fetch-linkedin-preview`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        linkedin_url: payload.linkedin_url,
        fallback_text: payload.fallback_text || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to fetch LinkedIn data." };
    return { data };
  } catch {
    return { error: "Network error fetching LinkedIn preview." };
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


function _buildAdminAlumniPayload(formData: FormData) {
  const rawBatch = String(formData.get("batch_year") || "").trim();
  const rawPkg = String(formData.get("package_lpa") || "").trim();
  const rawDob = String(formData.get("dob") || "").trim();
  const rawSrn = String(formData.get("srn") || "").trim().toUpperCase();

  return {
    srn: rawSrn || null,
    first_name: String(formData.get("first_name") || "").trim(),
    last_name: String(formData.get("last_name") || "").trim(),
    email: String(formData.get("email") || "").trim(),
    reva_email: String(formData.get("reva_email") || "").trim() || null,
    personal_email: String(formData.get("personal_email") || "").trim() || null,
    phone: String(formData.get("phone") || "").trim() || null,
    contact_no: String(formData.get("phone") || "").trim() || null,
    dob: rawDob || null,
    location: String(formData.get("location") || "").trim() || null,
    city: String(formData.get("location") || "").trim() || null,
    program: String(formData.get("program") || "").trim() || null,
    section: String(formData.get("section") || "").trim() || null,
    batch_year: rawBatch ? parseInt(rawBatch, 10) : null,
    company: String(formData.get("company") || "").trim() || null,
    job_role: String(formData.get("job_role") || "").trim() || null,
    package_lpa: rawPkg && !Number.isNaN(parseFloat(rawPkg)) ? parseFloat(rawPkg) : null,
    bio: String(formData.get("bio") || "").trim() || null,
    github_url: String(formData.get("github_url") || "").trim() || null,
    linkedin_url: String(formData.get("linkedin_url") || "").trim() || null,
  };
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
      body: JSON.stringify(_buildAdminAlumniPayload(formData)),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.detail || "Failed to create alumni" };
    return { data };
  } catch {
    return { error: "Network error" };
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
      body: JSON.stringify(_buildAdminAlumniPayload(formData)),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.detail || "Failed to update alumni" };
    return { data };
  } catch {
    return { error: "Network error" };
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

export async function updateHelpdeskInquiryAction(
  inquiryId: number,
  payload: { status?: "open" | "resolved"; admin_notes?: string | null }
): Promise<{ data?: unknown; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/inquiries/${inquiryId}`, {
      method: "PATCH",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.detail || "Failed to update helpdesk inquiry" };
    revalidatePath("/admin", "layout");
    revalidatePath("/admin/inquiries");
    return { data };
  } catch {
    return { error: "Network error while updating inquiry" };
  }
}

export async function deleteHelpdeskInquiryAction(
  inquiryId: number
): Promise<{ success?: boolean; error?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get("admin_token")?.value;
  if (!token) return { error: "Unauthorized" };

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/inquiries/${inquiryId}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${token}` },
    });
    if (!res.ok) return { error: "Failed to delete inquiry" };
    revalidatePath("/admin", "layout");
    revalidatePath("/admin/inquiries");
    return { success: true };
  } catch {
    return { error: "Network error while deleting inquiry" };
  }
}

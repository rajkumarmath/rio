const RAW_API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface FetchApiOptions extends RequestInit {
  revalidateSeconds?: number;
}

async function fetchApi<T>(endpoint: string, options: FetchApiOptions = {}): Promise<T> {
  const { revalidateSeconds, headers: customHeaders, ...restOptions } = options;
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = `${API_BASE_URL}${cleanEndpoint}`;
  try {
    const fetchOpts: RequestInit = {
      ...restOptions,
      headers: {
        "Content-Type": "application/json",
        ...customHeaders,
      },
    };
    if (typeof revalidateSeconds === "number" && revalidateSeconds >= 0) {
      fetchOpts.next = { revalidate: revalidateSeconds };
    } else {
      fetchOpts.cache = "no-store";
    }
    const response = await fetch(url, fetchOpts);

    if (!response.ok) {
      throw new ApiError(`API Error: ${response.statusText} (${response.status}) at ${url}`, response.status);
    }

    if (response.status === 204) {
      return {} as T;
    }

    return await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const msg = error instanceof Error ? error.message : "Network error";
    throw new ApiError(`Failed to fetch ${url}: ${msg}`, 500);
  }
}

// --- Alumni Types (Aligned with Tiered Backend Schemas) ---
export interface DepartmentInfo {
  name: string;
  code?: string;
}

export interface GraduationBatchInfo {
  year: number;
}

export interface EmploymentRecord {
  company: string;
  title: string;
  start_date?: string;
  end_date?: string;
  is_current: boolean;
}

export interface EducationRecord {
  degree: string;
  field_of_study: string;
  institution: string;
  start_year?: number;
  end_year?: number;
}

export interface Alumni {
  id: number;
  srn?: string | null;
  name?: string | null;
  first_name: string;
  last_name: string;
  section?: string | null;
  program?: string | null;
  batch_year?: number | null;

  company?: string | null;
  job_role?: string | null;
  package_lpa?: number | null;
  city?: string | null;
  location?: string | null;
  bio?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  avatar_url?: string | null;

  // GitHub & LinkedIn enrichment fields
  github_username?: string | null;
  github_avatar_url?: string | null;
  github_bio?: string | null;
  github_repos_count?: number | null;
  github_followers?: number | null;
  github_top_languages?: string[];
  github_last_synced_at?: string | null;
  linkedin_headline?: string | null;
  linkedin_skills?: string[];
  linkedin_experience_summary?: string | null;
  linkedin_last_synced_at?: string | null;
  contact_email?: string | null;
  contact_gmail?: string | null;

  // Present only on authenticated / self / admin responses
  email?: string | null;
  reva_email?: string | null;
  personal_email?: string | null;
  contact_no?: string | null;
  phone?: string | null;
  dob?: string | null;
  permanent_address?: string | null;

  is_claimed?: boolean;
  is_mentor?: boolean;
  open_to_mentor?: boolean;
  mentorship_topics?: string[];

  show_package?: boolean;
  show_personal_email?: boolean;
  show_city?: boolean;

  department?: DepartmentInfo | null;
  batch?: GraduationBatchInfo | null;
  employment_history: EmploymentRecord[];
  education_history: EducationRecord[];
}

export function resolveAvatarUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  const lower = trimmed.toLowerCase();
  if (lower.includes("avatars.githubusercontent.com") || lower.startsWith("data:image/svg+xml")) {
    return null;
  }
  if (lower.startsWith("data:image/")) {
    return trimmed;
  }
  if (lower.startsWith("https://")) {
    return trimmed;
  }
  if (trimmed.startsWith("/uploads/")) {
    const resolved = `${API_BASE_URL}${trimmed}`;
    if (resolved.startsWith("https://") || resolved.startsWith("http://localhost")) {
      return resolved;
    }
  }
  return null;
}

export function getAlumniAvatarUrl(alumnus: {
  avatar_url?: string | null;
}): string | null {
  return resolveAvatarUrl(alumnus.avatar_url);
}

export function buildGmailComposeUrl(email: string, alumniName: string): string {
  const cleanName = alumniName.trim() || "Alumnus";
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}&su=${encodeURIComponent(`Connecting via REVA AlumniSphere — ${cleanName}`)}&body=${encodeURIComponent(`Hi ${cleanName},\n\nI found your profile on REVA AlumniSphere and would love to connect with you.\n\nBest regards,`)}`;
}

export async function getLinkedInOAuthStatus(): Promise<{ oauth_configured: boolean }> {
  try {
    return await fetchApi<{ oauth_configured: boolean }>("/api/auth/linkedin/status");
  } catch {
    return { oauth_configured: false };
  }
}

export interface AlumniPaginatedResponse {
  items: Alumni[];
  total: number;
  page: number;
  limit?: number;
  size: number;
  total_pages?: number;
  pages: number;
}

export interface AlumniQueryParams {
  page?: number;
  size?: number;
  limit?: number;
  q?: string;
  search?: string;
  year?: number | string;
  department?: string;
  program?: string;
  section?: string;
  company?: string;
  designation?: string;
  location?: string;
  is_mentor?: boolean;
  open_to_mentor?: boolean;
  topic?: string;
  is_claimed?: boolean;
  min_package?: number | string;
  sort?: string;
}

export async function getAlumni(
  params: AlumniQueryParams = {},
  authToken?: string
): Promise<AlumniPaginatedResponse> {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      searchParams.append(key, String(value));
    }
  });
  const qs = searchParams.toString();
  const headers: Record<string, string> = {};
  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }
  return fetchApi<AlumniPaginatedResponse>(`/api/alumni/${qs ? "?" + qs : ""}`, { headers });
}

export async function getAlumniProfile(id: number, authToken?: string): Promise<Alumni> {
  const headers: Record<string, string> = {};
  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }
  return fetchApi<Alumni>(`/api/alumni/${id}`, { headers });
}

// --- Placement Analytics API ---
export interface ProgramSectionStat {
  section: string;
  total: number;
  placed: number;
  placement_percentage: number;
  average_lpa: number | null;
  highest_lpa: number | null;
}

export interface ProgramPlacementStat {
  program: string;
  total: number;
  placed: number;
  placement_percentage: number;
  average_lpa: number | null;
  highest_lpa: number | null;
  sections?: ProgramSectionStat[];
}

export interface SectionPlacementStat {
  section: string;
  total: number;
  placed: number;
  placement_percentage: number;
}

export interface CompanyHireStat {
  company: string;
  hires: number;
  average_lpa: number | null;
  highest_lpa: number | null;
}

export interface PlacementStats {
  total_alumni: number;
  total_placed: number;
  placement_percentage: number;
  average_lpa: number | null;
  median_lpa: number | null;
  highest_lpa: number | null;
  mentors_count: number;
  claimed_count: number;
  by_program: ProgramPlacementStat[];
  by_section: SectionPlacementStat[];
  top_companies: CompanyHireStat[];
}

export async function getPlacementStats(): Promise<PlacementStats> {
  return fetchApi<PlacementStats>("/api/stats/placements", { revalidateSeconds: 120 });
}

// --- Referrals API ---
export interface ReferralPost {
  id: number;
  alumni_id: number;
  company: string;
  role_title: string;
  job_type: string;
  apply_link_or_email: string;
  description: string;
  created_at: string;
  is_active: boolean;
  alumni_name?: string | null;
  alumni_srn?: string | null;
  alumni_program?: string | null;
  alumni_batch_year?: number | null;
  alumni_linkedin_url?: string | null;
}

export interface ReferralPaginatedResponse {
  items: ReferralPost[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export async function getReferrals(params: {
  page?: number;
  limit?: number;
  company?: string;
  job_type?: string;
  search?: string;
} = {}): Promise<ReferralPaginatedResponse> {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") sp.append(k, String(v));
  });
  const qs = sp.toString();
  return fetchApi<ReferralPaginatedResponse>(`/api/referrals/${qs ? "?" + qs : ""}`);
}

// --- Announcements API ---
export interface Announcement {
  id: number;
  title: string;
  content: string;
  posted_at: string;
  is_published: boolean;
  author_username?: string;
}

export interface AnnouncementPaginatedResponse {
  items: Announcement[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export async function getAnnouncements(page = 1, size = 20): Promise<AnnouncementPaginatedResponse> {
  return fetchApi<AnnouncementPaginatedResponse>(`/api/announcements/?page=${page}&size=${size}`, {
    revalidateSeconds: 180,
  });
}

export async function getAnnouncement(id: number): Promise<Announcement> {
  return fetchApi<Announcement>(`/api/announcements/${id}`, { revalidateSeconds: 180 });
}

// --- Association API ---
export interface AssociationInfo {
  mission: string;
  overview: string;
  contact_email: string;
  contact_phone: string;
  address: string;
  committee_members: Array<{ name: string; role: string }>;
  initiatives: Array<{ title: string; description: string }>;
}

export async function getAssociationInfo(): Promise<AssociationInfo> {
  return fetchApi<AssociationInfo>("/api/association/");
}

// --- Portal CMS Types & API ---
export interface SiteSection {
  id: number;
  section_key: string;
  title: string;
  content_json: Record<string, unknown>;
  updated_at?: string | null;
}

export interface CampusEvent {
  id: number;
  title: string;
  event_date: string;
  category: string;
  summary: string;
  report_url?: string | null;
  is_published: boolean;
  created_at?: string | null;
}

export interface AlumniConversation {
  id: number;
  author_name: string;
  batch_and_degree: string;
  quote: string;
  is_featured: boolean;
  display_order: number;
  created_at?: string | null;
}

export interface PortalData {
  sections: Record<string, SiteSection>;
  events: CampusEvent[];
  conversations: AlumniConversation[];
}

export async function getPortalData(): Promise<PortalData> {
  return fetchApi<PortalData>("/api/cms/portal-data", { revalidateSeconds: 120 });
}

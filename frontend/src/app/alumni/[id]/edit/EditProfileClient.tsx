"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getAlumniProfile,
  getAlumniAvatarUrl,
  getLinkedInOAuthStatus,
  API_BASE_URL,
  Alumni,
} from "@/lib/api";
import {
  updateAlumniProfileAction,
  syncAlumniGitHubAction,
  fetchAlumniLinkedInAction,
  uploadAlumniAvatarAction,
  deleteAlumniAvatarAction,
  revalidateAlumniPathsAction,
} from "@/app/actions";

function extractApiError(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const detail = (payload as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: string; loc?: unknown[] };
    if (first?.msg) {
      const loc = Array.isArray(first.loc) ? first.loc.join(".") : "";
      return loc ? `${loc}: ${first.msg}` : first.msg;
    }
  }
  return fallback;
}

const PRESET_TOPICS = [
  "AI/ML",
  "Cloud/DevOps",
  "Placements",
  "Data Science",
  "Full-Stack",
  "System Design",
  "Higher Studies",
  "Interview Prep",
];

export default function EditProfileClient({
  id,
  authToken,
  sessionAlumniId,
}: {
  id: string;
  authToken?: string;
  sessionAlumniId?: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isClaimedFlow = searchParams.get("claimed") === "1";
  const linkedInOAuthParam = searchParams.get("linkedin");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [syncingGithub, setSyncingGithub] = useState(false);
  const [syncingLinkedin, setSyncingLinkedin] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const savingRef = useRef(false);

  const getClientAuthToken = (): string | undefined => {
    if (typeof window !== "undefined") {
      try {
        const stored =
          window.localStorage.getItem("alumni_token") ||
          window.localStorage.getItem("access_token") ||
          window.localStorage.getItem("token");
        if (stored && stored.trim()) return stored.trim();
      } catch {
        // Ignore storage read errors
      }
    }
    return authToken;
  };
  const refreshedTokenRef = useRef<string | undefined>(undefined);

  const fetchWithSilentRefresh = async (url: string, init: RequestInit): Promise<Response> => {
    const initialToken = refreshedTokenRef.current || getClientAuthToken();
    const firstHeaders = new Headers(init.headers);
    if (initialToken) {
      firstHeaders.set("Authorization", `Bearer ${initialToken}`);
    }
    let res = await fetch(url, { ...init, headers: firstHeaders });
    if (res.status === 401) {
      try {
        const refreshRes = await fetch("/api/session/refresh", { method: "POST", cache: "no-store" });
        if (refreshRes.ok) {
          const rotated = (await refreshRes.json()) as { access_token?: string };
          if (rotated.access_token) {
            refreshedTokenRef.current = rotated.access_token;
            const retryHeaders = new Headers(init.headers);
            retryHeaders.set("Authorization", `Bearer ${rotated.access_token}`);
            res = await fetch(url, { ...init, headers: retryHeaders });
          }
        }
      } catch {
        // Keep original 401 response
      }
    }
    return res;
  };
  const [linkedinAuthwallMsg, setLinkedinAuthwallMsg] = useState<string | null>(null);
  const [linkedinOauthEnabled, setLinkedinOauthEnabled] = useState(false);
  const [profile, setProfile] = useState<Alumni | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(
    isClaimedFlow
      ? "Profile verified via OTP. Customize your career details, sync GitHub/LinkedIn, and configure privacy below."
      : linkedInOAuthParam === "synced"
        ? "LinkedIn OpenID Connect profile synced successfully."
        : null
  );

  // Editable fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [company, setCompany] = useState("");
  const [jobRole, setJobRole] = useState("");
  const [city, setCity] = useState("");
  const [personalEmail, setPersonalEmail] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [openToMentor, setOpenToMentor] = useState(false);
  const [mentorshipTopics, setMentorshipTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState("");

  // Sync panel states
  const [overwriteFromSync, setOverwriteFromSync] = useState(false);
  const [linkedinSummaryInput, setLinkedinSummaryInput] = useState("");
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Tiered privacy toggles
  const [showPackage, setShowPackage] = useState(false);
  const [showPersonalEmail, setShowPersonalEmail] = useState(false);
  const [showCity, setShowCity] = useState(true);

  const hydrateFromProfile = (data: Alumni) => {
    setProfile(data);
    setFirstName(data.first_name || "");
    setLastName(data.last_name || "");
    setCity(data.city || data.location || "");
    setPersonalEmail(data.personal_email || "");
    setBio(data.bio || data.github_bio || "");
    setLinkedinUrl(data.linkedin_url || "");
    setGithubUrl(data.github_url || data.github_username || "");
    setAvatarUrl(data.avatar_url || "");
    setOpenToMentor(Boolean(data.open_to_mentor || data.is_mentor));
    setMentorshipTopics(data.mentorship_topics || []);
    setShowPackage(Boolean(data.show_package));
    setShowPersonalEmail(Boolean(data.show_personal_email));
    setShowCity(data.show_city === undefined ? true : Boolean(data.show_city));
    setLinkedinSummaryInput(data.linkedin_experience_summary || data.linkedin_headline || "");

    const currEmp = data.employment_history?.find((e) => e.is_current) || data.employment_history?.[0];
    setCompany(data.company || currEmp?.company || "");
    setJobRole(data.job_role || currEmp?.title || data.linkedin_headline || "");
  };

  useEffect(() => {
    try {
      window.localStorage.removeItem("admin_token");
    } catch {
      // Ignore storage errors
    }

    if (!authToken || (sessionAlumniId !== undefined && Number(sessionAlumniId) !== Number(id))) {
      router.replace("/signin");
      return;
    }

    async function loadProfile() {
      try {
        const [data, oauthStatus] = await Promise.all([
          getAlumniProfile(parseInt(id, 10), authToken),
          getLinkedInOAuthStatus(),
        ]);
        hydrateFromProfile(data);
        setLinkedinOauthEnabled(oauthStatus.oauth_configured);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load alumni profile");
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [id, authToken, sessionAlumniId, router]);

  const toggleTopic = (topic: string) => {
    setMentorshipTopics((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const addCustomTopic = () => {
    const trimmed = customTopic.trim();
    if (trimmed && !mentorshipTopics.includes(trimmed)) {
      setMentorshipTopics((prev) => [...prev, trimmed]);
      setCustomTopic("");
    }
  };

  const previewAvatar = getAlumniAvatarUrl({
    avatar_url: avatarUrl,
  });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    setSuccessMessage(null);

    const fd = new FormData();
    fd.append("file", file);
    const token = getClientAuthToken();

    if (token) {
      try {
        const res = await fetchWithSilentRefresh(`${API_BASE_URL}/api/alumni/${id}/avatar`, {
          method: "POST",
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        setUploadingPhoto(false);
        if (!res.ok) {
          setError(extractApiError(data, "Failed to upload profile photo."));
          return;
        }
        hydrateFromProfile(data as Alumni);
        setSuccessMessage("Profile photo uploaded successfully.");
        router.refresh();
        return;
      } catch {
        setUploadingPhoto(false);
        setError("Network error uploading profile photo.");
        return;
      }
    }

    const res = await uploadAlumniAvatarAction(parseInt(id, 10), fd);
    setUploadingPhoto(false);

    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.data) {
      hydrateFromProfile(res.data as Alumni);
      setSuccessMessage("Profile photo uploaded successfully.");
      router.refresh();
    }
  };

  const handlePhotoRemove = async () => {
    setUploadingPhoto(true);
    setError(null);
    setSuccessMessage(null);
    const token = getClientAuthToken();

    if (token) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/alumni/${id}/avatar`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        setUploadingPhoto(false);
        if (!res.ok) {
          setError(extractApiError(data, "Failed to remove profile photo."));
          return;
        }
        hydrateFromProfile(data as Alumni);
        setSuccessMessage("Profile photo removed.");
        router.refresh();
        return;
      } catch {
        setUploadingPhoto(false);
        setError("Network error removing profile photo.");
        return;
      }
    }

    const res = await deleteAlumniAvatarAction(parseInt(id, 10));
    setUploadingPhoto(false);

    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.data) {
      hydrateFromProfile(res.data as Alumni);
      setSuccessMessage("Profile photo removed.");
      router.refresh();
    }
  };

  const handleGitHubSync = async () => {
    if (!githubUrl.trim()) {
      setSyncError("Enter your GitHub username or profile URL first.");
      return;
    }
    setSyncingGithub(true);
    setSyncError(null);
    setSyncNotice(null);
    const token = getClientAuthToken();

    if (token) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/alumni/${id}/sync-github`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            github_url_or_username: githubUrl.trim(),
            overwrite_existing: overwriteFromSync,
          }),
        });
        const data = await res.json().catch(() => ({}));
        setSyncingGithub(false);
        if (!res.ok) {
          setSyncError(extractApiError(data, "Failed to fetch GitHub profile."));
          return;
        }
        const updated = data as Alumni;
        hydrateFromProfile(updated);
        const langs = (updated.github_top_languages || []).join(", ") || "N/A";
        setSyncNotice(
          `Synced GitHub @${updated.github_username} (${updated.github_repos_count ?? 0} repos, languages: ${langs}).`
        );
        router.refresh();
        return;
      } catch {
        setSyncingGithub(false);
        setSyncError("Network error while contacting GitHub sync service.");
        return;
      }
    }

    const res = await syncAlumniGitHubAction(parseInt(id, 10), {
      github_url_or_username: githubUrl.trim(),
      overwrite_existing: overwriteFromSync,
    });
    setSyncingGithub(false);

    if (res.error) {
      setSyncError(res.error);
      return;
    }
    if (res.data) {
      const updated = res.data as Alumni;
      hydrateFromProfile(updated);
      const langs = (updated.github_top_languages || []).join(", ") || "N/A";
      setSyncNotice(
        `Synced GitHub @${updated.github_username} (${updated.github_repos_count ?? 0} repos, languages: ${langs}).`
      );
      router.refresh();
    }
  };

  const handleLinkedInFetch = async () => {
    if (!linkedinUrl.trim()) {
      setSyncError("Enter your LinkedIn profile URL (https://www.linkedin.com/in/username).");
      return;
    }
    setSyncingLinkedin(true);
    setSyncError(null);
    setSyncNotice(null);
    setLinkedinAuthwallMsg(null);
    const token = getClientAuthToken();

    if (token) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/alumni/${id}/fetch-linkedin`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            linkedin_url: linkedinUrl.trim(),
            fallback_text: linkedinSummaryInput.trim() || null,
            overwrite_existing: overwriteFromSync,
          }),
        });
        const data = await res.json().catch(() => ({}));
        setSyncingLinkedin(false);
        if (!res.ok) {
          setSyncError(extractApiError(data, "Failed to fetch LinkedIn profile data."));
          return;
        }
        if (data.status === "authwall_blocked") {
          setLinkedinAuthwallMsg(
            data.message ||
              "LinkedIn blocked automated fetch. Paste your LinkedIn headline/About/Contact text below to auto-extract role, company, skills, and Gmail."
          );
          return;
        }
        if (data.profile) {
          const updated = data.profile as Alumni;
          hydrateFromProfile(updated);
          if (data.job_role) setJobRole(data.job_role);
          if (data.company) setCompany(data.company);
          if (data.city) setCity(data.city);
          if (data.bio) setBio(data.bio);
          if (data.personal_email) setPersonalEmail(data.personal_email);
          const skillCount = (updated.linkedin_skills || []).length;
          const gmailNote = data.extracted_gmail ? `, Gmail extracted: ${data.extracted_gmail}` : "";
          setSyncNotice(
            `LinkedIn details synced${skillCount > 0 ? ` (${skillCount} skills extracted)` : ""}${gmailNote}.`
          );
          router.refresh();
        }
        return;
      } catch {
        setSyncingLinkedin(false);
        setSyncError("Network error while fetching LinkedIn details.");
        return;
      }
    }

    const res = await fetchAlumniLinkedInAction(parseInt(id, 10), {
      linkedin_url: linkedinUrl.trim(),
      fallback_text: linkedinSummaryInput.trim() || undefined,
      overwrite_existing: overwriteFromSync,
    });
    setSyncingLinkedin(false);

    if (res.error) {
      setSyncError(res.error);
      return;
    }
    if (res.status === "authwall_blocked") {
      setLinkedinAuthwallMsg(
        res.message ||
          "LinkedIn blocked automated fetch. Paste your LinkedIn headline/About/Contact text below to auto-extract role, company, skills, and Gmail."
      );
      return;
    }
    if (res.profile) {
      const updated = res.profile as Alumni;
      hydrateFromProfile(updated);
      if (res.job_role) setJobRole(res.job_role);
      if (res.company) setCompany(res.company);
      if (res.city) setCity(res.city);
      if (res.bio) setBio(res.bio);
      if (res.personal_email) setPersonalEmail(res.personal_email);
      const skillCount = (updated.linkedin_skills || []).length;
      const gmailNote = res.extracted_gmail ? `, Gmail extracted: ${res.extracted_gmail}` : "";
      setSyncNotice(
        `LinkedIn details synced${skillCount > 0 ? ` (${skillCount} skills extracted)` : ""}${gmailNote}.`
      );
      router.refresh();
    }
  };

  const handleSave = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    const payload = {
      first_name: firstName,
      last_name: lastName,
      company,
      job_role: jobRole,
      title: jobRole,
      package_lpa: profile?.package_lpa ?? null,
      city,
      location: city,
      personal_email: personalEmail.trim() || null,
      linkedin_url: linkedinUrl,
      github_url: githubUrl,
      avatar_url: avatarUrl,
      bio,
      open_to_mentor: openToMentor,
      is_mentor: openToMentor,
      mentorship_topics: mentorshipTopics,
      show_package: showPackage,
      show_personal_email: showPersonalEmail,
      show_city: showCity,
    };

    try {
      const token = getClientAuthToken();
      if (token) {
        const res = await fetchWithSilentRefresh(`${API_BASE_URL}/api/alumni/${id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        const resData = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(extractApiError(resData, "Failed to update profile."));
          return;
        }
        await revalidateAlumniPathsAction(parseInt(id, 10)).catch(() => undefined);
      } else {
        const res = await updateAlumniProfileAction(parseInt(id, 10), payload);
        if (res?.error) {
          setError(res.error);
          return;
        }
      }

      setSuccessMessage("Profile & privacy settings saved!");
      router.push("/");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-lg text-center text-secondary">
        Loading alumni profile editor...
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="container py-lg text-center" style={{ color: "#991b1b" }}>
        {error}
      </div>
    );
  }

  return (
    <div className="container py-lg" style={{ maxWidth: "880px", margin: "0 auto" }}>
      <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
        <Link href={`/alumni/${id}`} className="text-sm font-semibold" style={{ color: "#1e293b" }}>
          &larr; View Public Profile
        </Link>
        <div className="flex gap-sm items-center">
          {profile?.srn && (
            <span className="badge-reva-navy">{profile.srn}</span>
          )}
          <Link href="/referrals" className="btn btn-outline" style={{ padding: "0.45rem 0.9rem", fontSize: "0.85rem" }}>
            Post a Job Referral &rarr;
          </Link>
        </div>
      </div>

      {/* Connected Profiles & Auto-Sync Card */}
      <div
        className="card mb-lg"
        style={{
          padding: "2rem",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderTop: "4px solid #e85d04",
        }}
      >
        <div className="flex justify-between items-start mb-md" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
          <div>
            <span className="badge-reva-navy mb-xs">AUTOMATIC PROFILE ENRICHMENT</span>
            <h2 style={{ fontSize: "1.35rem", color: "#1e293b", marginTop: "0.25rem" }}>
              Connected Profiles &amp; Auto-Sync
            </h2>
            <p className="text-xs mt-xs" style={{ color: "#64748b" }}>
              Pull your avatar, repository count, languages, headline, and tech stack from GitHub or LinkedIn.
            </p>
          </div>
          <label className="flex items-center gap-xs text-xs font-semibold" style={{ color: "#334155", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={overwriteFromSync}
              onChange={(e) => setOverwriteFromSync(e.target.checked)}
              style={{ accentColor: "#e85d04" }}
            />
            Overwrite existing bio/company/city
          </label>
        </div>

        {syncNotice && (
          <div
            className="mb-md text-xs"
            style={{
              padding: "0.75rem 1rem",
              borderRadius: "6px",
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              color: "#c2410c",
              fontWeight: 600,
            }}
          >
            {syncNotice}
          </div>
        )}

        {syncError && (
          <div
            className="mb-md text-xs"
            style={{
              padding: "0.75rem 1rem",
              borderRadius: "6px",
              background: "#fee2e2",
              border: "1px solid #dc2626",
              color: "#991b1b",
              fontWeight: 600,
            }}
          >
            {syncError}
          </div>
        )}

        <div className="grid grid-cols-2 gap-md">
          {/* GitHub Sync Box */}
          <div style={{ padding: "1.15rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
            <h3 style={{ fontSize: "1rem", color: "#1e293b", marginBottom: "0.35rem" }}>GitHub Profile Sync</h3>
            <p className="text-xs mb-sm" style={{ color: "#64748b" }}>
              Fetches public repos, followers, bio, and top 4 languages via GitHub REST API.
            </p>
            <input
              type="text"
              className="input-field mb-sm"
              placeholder="username or https://github.com/username"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
            />
            <button
              type="button"
              onClick={handleGitHubSync}
              disabled={syncingGithub}
              className="btn btn-primary"
              style={{ width: "100%", padding: "0.6rem" }}
            >
              {syncingGithub ? "Fetching from GitHub..." : "Fetch from GitHub"}
            </button>

            {profile?.github_username && (
              <div className="mt-sm pt-xs text-xs" style={{ borderTop: "1px solid #e5e7eb", color: "#334155" }}>
                <strong>@{profile.github_username}</strong> &bull; {profile.github_repos_count ?? 0} Repos
                {profile.github_top_languages && profile.github_top_languages.length > 0 && (
                  <div className="flex gap-xs mt-xs" style={{ flexWrap: "wrap" }}>
                    {profile.github_top_languages.map((lang) => (
                      <span key={lang} className="tag" style={{ fontSize: "0.7rem" }}>
                        {lang}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* LinkedIn Sync & Gmail Extractor Box */}
          <div style={{ padding: "1.15rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
            <h3 style={{ fontSize: "1rem", color: "#1e293b", marginBottom: "0.35rem" }}>LinkedIn Data &amp; Gmail Extractor</h3>
            <p className="text-xs mb-sm" style={{ color: "#64748b" }}>
              Fetch public role, company, and Gmail from your LinkedIn URL, or paste your LinkedIn headline/About text below.
            </p>
            <div className="flex gap-xs mb-xs" style={{ flexWrap: "wrap" }}>
              <input
                type="url"
                className="input-field"
                style={{ flex: 1, minWidth: "180px" }}
                placeholder="https://www.linkedin.com/in/username"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
              />
              <button
                type="button"
                onClick={handleLinkedInFetch}
                disabled={syncingLinkedin}
                className="btn btn-accent"
                style={{ whiteSpace: "nowrap", padding: "0.55rem 0.9rem", fontSize: "0.84rem" }}
              >
                {syncingLinkedin ? "Fetching..." : "Fetch LinkedIn Data"}
              </button>
            </div>

            {linkedinAuthwallMsg && (
              <div
                className="text-xs mb-xs"
                style={{
                  padding: "0.6rem 0.75rem",
                  borderRadius: "6px",
                  background: "#fff7ed",
                  border: "1px solid #fed7aa",
                  color: "#c2410c",
                  fontWeight: 600,
                }}
              >
                {linkedinAuthwallMsg}
              </div>
            )}

            <textarea
              rows={2}
              className="input-field mb-sm"
              placeholder="Paste LinkedIn Headline / About / Contact info to extract role, skills, and @gmail.com..."
              value={linkedinSummaryInput}
              onChange={(e) => setLinkedinSummaryInput(e.target.value)}
            />
            <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={handleLinkedInFetch}
                disabled={syncingLinkedin}
                className="btn btn-primary"
                style={{ flex: 1, padding: "0.55rem", fontSize: "0.84rem" }}
              >
                {syncingLinkedin ? "Extracting..." : "Extract from URL / Text"}
              </button>
              {linkedinOauthEnabled && authToken && (
                <a
                  href={`${API_BASE_URL}/api/auth/linkedin/connect?alumni_id=${encodeURIComponent(id)}&token=${encodeURIComponent(authToken)}`}
                  className="btn btn-outline"
                  style={{ padding: "0.55rem 0.85rem", fontSize: "0.82rem" }}
                >
                  Connect with LinkedIn
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Profile Form Card */}
      <div
        className="card"
        style={{
          padding: "2.25rem",
          background: "#ffffff",
          color: "#1e293b",
          border: "1px solid #e5e7eb",
        }}
      >
        <div className="mb-lg">
          <h1 style={{ fontSize: "1.9rem", color: "#1e293b" }}>
            Update Profile &amp; Privacy Controls
          </h1>
          <p className="text-sm mt-xs" style={{ color: "#64748b" }}>
            Manage your career details, LinkedIn &amp; GitHub profiles, mentorship topics, and directory privacy visibility.
          </p>
        </div>

        {successMessage && (
          <div
            className="mb-md text-sm"
            style={{
              padding: "0.9rem 1rem",
              borderRadius: "6px",
              background: "#fff7ed",
              color: "#c2410c",
              border: "1px solid #fed7aa",
              fontWeight: 600,
            }}
          >
            {successMessage}
          </div>
        )}

        {error && (
          <div
            className="mb-md text-sm"
            style={{
              padding: "0.85rem",
              borderRadius: "6px",
              background: "#fee2e2",
              border: "1px solid #dc2626",
              color: "#991b1b",
              fontWeight: 500,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="flex flex-col gap-lg">
          {/* Profile Picture Manager (Gallery Add / Replace / Remove) */}
          <div
            id="photo-upload"
            style={{
              background: "#f8f9fa",
              border: "1px solid #e5e7eb",
              borderRadius: "8px",
              padding: "1.25rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1.25rem",
              flexWrap: "wrap",
            }}
          >
            <div className="flex items-center gap-md" style={{ flexWrap: "wrap" }}>
              {previewAvatar && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewAvatar}
                  alt={`${firstName} ${lastName}`}
                  className="avatar-circle"
                  style={{ width: "84px", height: "84px", border: "3px solid #e85d04" }}
                />
              )}

              <div>
                <div className="text-xs font-semibold uppercase tracking-wide mb-xs" style={{ color: "#e85d04" }}>
                  Profile Picture
                </div>
                <div style={{ fontWeight: 700, fontSize: "1.1rem", color: "#1e293b" }}>
                  {firstName} {lastName}
                </div>
                <div className="text-xs mt-xs" style={{ color: "#64748b" }}>
                  {profile?.program || profile?.department?.name || "REVA University"}
                  {profile?.section ? ` • Section ${profile.section}` : ""}
                  {profile?.batch_year || profile?.batch?.year ? ` • Batch ${profile?.batch_year || profile?.batch?.year}` : ""}
                </div>
                <div className="flex gap-xs mt-sm" style={{ flexWrap: "wrap" }}>
                  <span className="badge-claimed">Verified Owner</span>
                  {openToMentor && (
                    <span
                      style={{
                        padding: "0.2rem 0.6rem",
                        borderRadius: "4px",
                        background: "#e85d04",
                        color: "#ffffff",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                      }}
                    >
                      Open to Mentor
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-xs" style={{ flexWrap: "wrap" }}>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: "none" }}
                onChange={handlePhotoUpload}
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
                className="btn btn-outline"
                style={{ fontSize: "0.84rem" }}
              >
                {uploadingPhoto
                  ? "Uploading..."
                  : previewAvatar
                    ? "Replace Photo"
                    : "Add Photo from Gallery"}
              </button>
              {previewAvatar && (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={handlePhotoRemove}
                  className="btn btn-outline"
                  style={{
                    fontSize: "0.82rem",
                    background: "#fee2e2",
                    borderColor: "#fca5a5",
                    color: "#991b1b",
                  }}
                >
                  Remove Photo
                </button>
              )}
            </div>
          </div>

          {/* 1. Career & Location */}
          <div>
            <h3 style={{ fontSize: "1.1rem", marginBottom: "0.9rem", color: "#e85d04" }}>
              1. Career, Role &amp; Links
            </h3>
            <div className="grid grid-cols-2 gap-md">
              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                  Current Company
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Walmart, Capgemini, Stellantis"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                  Job Role / Designation
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. ML Engineer, Software Developer"
                  value={jobRole}
                  onChange={(e) => setJobRole(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                  Current City
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Bengaluru"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                  Custom Avatar URL (Optional)
                </label>
                <input
                  type="url"
                  className="input-field"
                  placeholder="https://..."
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                  LinkedIn Profile URL
                </label>
                <div className="flex gap-xs">
                  <input
                    type="url"
                    className="input-field"
                    style={{ flex: 1 }}
                    placeholder="https://www.linkedin.com/in/username"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={handleLinkedInFetch}
                    disabled={syncingLinkedin}
                    className="btn btn-outline"
                    style={{ whiteSpace: "nowrap", fontSize: "0.82rem", padding: "0.5rem 0.85rem" }}
                  >
                    {syncingLinkedin ? "Fetching..." : "Fetch LinkedIn Data"}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                  Personal Gmail Address (For Connecting &amp; OTPs)
                </label>
                <input
                  type="email"
                  className="input-field"
                  placeholder="yourname@gmail.com"
                  value={personalEmail}
                  onChange={(e) => setPersonalEmail(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                  GitHub Profile URL
                </label>
                <input
                  type="url"
                  className="input-field"
                  placeholder="https://github.com/username"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                />
              </div>
            </div>

            <div className="mt-md">
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                About / Bio
              </label>
              <textarea
                className="input-field"
                rows={4}
                placeholder="Share your work, tech stack, and advice for juniors..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                style={{ resize: "vertical" }}
              />
            </div>
          </div>

          {/* 2. Mentorship Settings */}
          <div
            style={{
              padding: "1.25rem",
              background: "#f8f9fa",
              borderRadius: "8px",
              border: openToMentor ? "1px solid #e85d04" : "1px solid #e5e7eb",
            }}
          >
            <div className="flex items-start gap-md mb-md">
              <input
                type="checkbox"
                id="openToMentor"
                checked={openToMentor}
                onChange={(e) => setOpenToMentor(e.target.checked)}
                style={{ width: "20px", height: "20px", marginTop: "3px", cursor: "pointer", accentColor: "#e85d04" }}
              />
              <label htmlFor="openToMentor" style={{ cursor: "pointer", flex: 1 }}>
                <div style={{ fontWeight: 700, color: "#1e293b" }}>
                  Open to Mentor REVA Students &amp; Juniors
                </div>
                <p className="text-xs mt-xs" style={{ color: "#64748b" }}>
                  Displays an &ldquo;Open to Mentor&rdquo; badge and lists you in topic-based mentor searches.
                </p>
              </label>
            </div>

            <div>
              <div className="text-xs font-semibold mb-xs" style={{ color: "#334155" }}>
                Select Mentorship Topics
              </div>
              <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
                {PRESET_TOPICS.map((topic) => {
                  const selected = mentorshipTopics.includes(topic);
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleTopic(topic)}
                      style={{
                        padding: "0.35rem 0.75rem",
                        borderRadius: "6px",
                        border: selected ? "1px solid #e85d04" : "1px solid #cbd5e1",
                        background: selected ? "#e85d04" : "#ffffff",
                        color: selected ? "#ffffff" : "#334155",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-xs mt-sm">
                <input
                  type="text"
                  className="input-field"
                  placeholder="Add custom topic (e.g. Competitive Coding)"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  style={{ padding: "0.5rem 0.8rem" }}
                />
                <button
                  type="button"
                  onClick={addCustomTopic}
                  className="btn btn-outline"
                  style={{ whiteSpace: "nowrap" }}
                >
                  Add Topic
                </button>
              </div>
            </div>
          </div>

          {/* 3. Tiered Privacy Switches */}
          <div
            style={{
              padding: "1.25rem",
              background: "#f8f9fa",
              borderRadius: "8px",
              border: "1px solid #e5e7eb",
            }}
          >
            <h3 style={{ fontSize: "1.05rem", marginBottom: "0.85rem", color: "#e85d04" }}>
              3. Tiered Privacy Controls
            </h3>
            <p className="text-xs mb-md" style={{ color: "#64748b" }}>
              Phone numbers, Date of Birth, and permanent addresses are strictly masked from all public &amp; peer views.
            </p>

            <div className="flex flex-col gap-sm">
              <label className="flex items-center gap-sm text-sm" style={{ cursor: "pointer", color: "#1e293b" }}>
                <input
                  type="checkbox"
                  checked={showCity}
                  onChange={(e) => setShowCity(e.target.checked)}
                  style={{ width: "18px", height: "18px", accentColor: "#e85d04" }}
                />
                <span>Show City on public directory card ({city || "Unset"})</span>
              </label>

              <label className="flex items-center gap-sm text-sm" style={{ cursor: "pointer", color: "#1e293b" }}>
                <input
                  type="checkbox"
                  checked={showPersonalEmail}
                  onChange={(e) => setShowPersonalEmail(e.target.checked)}
                  style={{ width: "18px", height: "18px", accentColor: "#e85d04" }}
                />
                <span>Show Gmail on Public Profile (Allow Direct Gmail Connect)</span>
              </label>

              <label className="flex items-center gap-sm text-sm" style={{ cursor: "pointer", color: "#1e293b" }}>
                <input
                  type="checkbox"
                  checked={showPackage}
                  onChange={(e) => setShowPackage(e.target.checked)}
                  style={{ width: "18px", height: "18px", accentColor: "#e85d04" }}
                />
                <span>
                  Show Placement Package (LPA) publicly{profile?.package_lpa ? ` (${profile.package_lpa} LPA)` : ""}
                </span>
              </label>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="text-sm"
              style={{
                padding: "0.9rem 1rem",
                borderRadius: "6px",
                background: "#fee2e2",
                color: "#991b1b",
                border: "1px solid #dc2626",
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="text-sm"
              style={{
                padding: "0.9rem 1rem",
                borderRadius: "6px",
                background: "#fff7ed",
                color: "#c2410c",
                border: "1px solid #fed7aa",
                fontWeight: 600,
              }}
            >
              {successMessage}
            </div>
          )}

          <div className="flex items-center justify-between mt-sm" style={{ flexWrap: "wrap", gap: "1rem" }}>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="btn btn-outline"
            >
              Cancel &amp; Return
            </button>

            <button
              type="submit"
              disabled={saving}
              onClick={handleSave}
              className="btn btn-accent"
              style={{ padding: "0.85rem 2.25rem", fontSize: "0.98rem" }}
            >
              {saving ? "Saving..." : "Save Profile & Privacy"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

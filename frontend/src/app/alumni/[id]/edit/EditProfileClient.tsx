"use client";

import { useState, useEffect } from "react";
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
  syncAlumniLinkedInAction,
} from "@/app/actions";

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
}: {
  id: string;
  authToken?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isClaimedFlow = searchParams.get("claimed") === "1";
  const linkedInOAuthParam = searchParams.get("linkedin");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingGithub, setSyncingGithub] = useState(false);
  const [syncingLinkedin, setSyncingLinkedin] = useState(false);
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
    setBio(data.bio || data.github_bio || "");
    setLinkedinUrl(data.linkedin_url || "");
    setGithubUrl(data.github_url || data.github_username || "");
    setAvatarUrl(data.avatar_url || data.github_avatar_url || "");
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
  }, [id, authToken]);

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
    github_avatar_url: profile?.github_avatar_url,
    github_username: profile?.github_username,
    linkedin_url: linkedinUrl,
    first_name: firstName,
    last_name: lastName,
  });

  const handleGitHubSync = async () => {
    if (!githubUrl.trim()) {
      setSyncError("Enter your GitHub username or profile URL first.");
      return;
    }
    setSyncingGithub(true);
    setSyncError(null);
    setSyncNotice(null);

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

  const handleLinkedInSync = async () => {
    if (!linkedinUrl.trim()) {
      setSyncError("Enter your LinkedIn profile URL (https://www.linkedin.com/in/username).");
      return;
    }
    setSyncingLinkedin(true);
    setSyncError(null);
    setSyncNotice(null);

    const res = await syncAlumniLinkedInAction(parseInt(id, 10), {
      linkedin_url: linkedinUrl.trim(),
      profile_text_or_headline: linkedinSummaryInput.trim() || undefined,
      overwrite_existing: overwriteFromSync,
    });
    setSyncingLinkedin(false);

    if (res.error) {
      setSyncError(res.error);
      return;
    }
    if (res.data) {
      const updated = res.data as Alumni;
      hydrateFromProfile(updated);
      const skillCount = (updated.linkedin_skills || []).length;
      setSyncNotice(
        `Synced LinkedIn URL${skillCount > 0 ? ` and extracted ${skillCount} skill tags` : ""}.`
      );
      router.refresh();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await updateAlumniProfileAction(parseInt(id, 10), {
        first_name: firstName,
        last_name: lastName,
        company,
        job_role: jobRole,
        title: jobRole,
        city,
        location: city,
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
      });

      if (res?.error) {
        setError(res.error);
        return;
      }

      setSuccessMessage("Profile and privacy preferences updated successfully.");
      setTimeout(() => {
        router.refresh();
      }, 400);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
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
              Fetches avatar, public repos, followers, bio, and top 4 languages via GitHub REST API.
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

          {/* LinkedIn Sync Box */}
          <div style={{ padding: "1.15rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
            <h3 style={{ fontSize: "1rem", color: "#1e293b", marginBottom: "0.35rem" }}>LinkedIn Profile Sync</h3>
            <p className="text-xs mb-sm" style={{ color: "#64748b" }}>
              Save your LinkedIn URL and optionally paste your headline or About summary to extract skills &amp; role.
            </p>
            <input
              type="url"
              className="input-field mb-xs"
              placeholder="https://www.linkedin.com/in/username"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
            />
            <textarea
              rows={2}
              className="input-field mb-sm"
              placeholder="Optional: Paste headline or About summary (e.g. ML Engineer at Walmart | Python, React)"
              value={linkedinSummaryInput}
              onChange={(e) => setLinkedinSummaryInput(e.target.value)}
            />
            <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={handleLinkedInSync}
                disabled={syncingLinkedin}
                className="btn btn-accent"
                style={{ flex: 1, padding: "0.6rem" }}
              >
                {syncingLinkedin ? "Syncing..." : "Sync LinkedIn Details"}
              </button>
              {linkedinOauthEnabled && authToken && (
                <a
                  href={`${API_BASE_URL}/api/auth/linkedin/connect?alumni_id=${encodeURIComponent(id)}&token=${encodeURIComponent(authToken)}`}
                  className="btn btn-outline"
                  style={{ padding: "0.6rem 0.9rem", fontSize: "0.82rem" }}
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

        <form onSubmit={handleSubmit} className="flex flex-col gap-lg">
          {/* Avatar + Institutional Read-Only Summary */}
          <div
            style={{
              background: "#f8f9fa",
              border: "1px solid #e5e7eb",
              borderRadius: "8px",
              padding: "1.25rem",
              display: "flex",
              alignItems: "center",
              gap: "1.25rem",
              flexWrap: "wrap",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewAvatar}
              alt="Profile Preview"
              className="avatar-circle"
              style={{ width: "84px", height: "84px", border: "3px solid #e85d04" }}
              onError={(e) => {
                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName + " " + lastName)}&background=e85d04&color=ffffff&bold=true`;
              }}
            />

            <div style={{ flex: 1, minWidth: "220px" }}>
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
                <input
                  type="url"
                  className="input-field"
                  placeholder="https://www.linkedin.com/in/username"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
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
                <span>Show Personal Email to authenticated REVA students/alumni only</span>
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

          <div className="flex items-center justify-between mt-sm" style={{ flexWrap: "wrap", gap: "1rem" }}>
            <Link href={`/alumni/${id}`} className="btn btn-outline">
              Cancel &amp; Return
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="btn btn-accent"
              style={{ padding: "0.85rem 2.25rem", fontSize: "0.98rem" }}
            >
              {saving ? "Saving Changes..." : "Save Profile & Privacy"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

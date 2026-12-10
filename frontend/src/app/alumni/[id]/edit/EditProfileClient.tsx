"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getAlumniProfile, getAlumniAvatarUrl, Alumni } from "@/lib/api";
import { updateAlumniProfileAction } from "@/app/actions";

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

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Alumni | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(
    isClaimedFlow ? "Profile verified via OTP. Customize your career details, mentorship availability, and privacy controls below." : null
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

  // Tiered privacy toggles
  const [showPackage, setShowPackage] = useState(false);
  const [showPersonalEmail, setShowPersonalEmail] = useState(false);
  const [showCity, setShowCity] = useState(true);

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await getAlumniProfile(parseInt(id, 10), authToken);
        setProfile(data);
        setFirstName(data.first_name || "");
        setLastName(data.last_name || "");
        setCity(data.city || data.location || "");
        setBio(data.bio || "");
        setLinkedinUrl(data.linkedin_url || "");
        setGithubUrl(data.github_url || "");
        setAvatarUrl(data.avatar_url || "");
        setOpenToMentor(Boolean(data.open_to_mentor || data.is_mentor));
        setMentorshipTopics(data.mentorship_topics || []);
        setShowPackage(Boolean(data.show_package));
        setShowPersonalEmail(Boolean(data.show_personal_email));
        setShowCity(data.show_city === undefined ? true : Boolean(data.show_city));

        const currEmp = data.employment_history?.find((e) => e.is_current) || data.employment_history?.[0];
        setCompany(data.company || currEmp?.company || "");
        setJobRole(data.job_role || currEmp?.title || "");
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
    linkedin_url: linkedinUrl,
    first_name: firstName,
    last_name: lastName,
  });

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
      <div className="container py-lg text-center" style={{ color: "#dc2626" }}>
        {error}
      </div>
    );
  }

  return (
    <div className="container py-lg" style={{ maxWidth: "860px", margin: "0 auto" }}>
      <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
        <Link href={`/alumni/${id}`} className="text-sm font-semibold">
          ← View Public Profile
        </Link>
        <div className="flex gap-sm items-center">
          {profile?.srn && (
            <span className="badge-reva-navy">{profile.srn}</span>
          )}
          <Link href="/referrals" className="btn btn-outline" style={{ padding: "0.45rem 0.9rem", fontSize: "0.85rem" }}>
            Post a Job Referral →
          </Link>
        </div>
      </div>

      <div
        className="card"
        style={{
          padding: "2.5rem",
          background: "#0f172a",
          color: "#f8fafc",
          border: "1px solid #334155",
        }}
      >
        <div className="mb-lg">
          <h1 style={{ fontSize: "2rem", color: "#ffffff" }}>
            Update Profile &amp; Privacy Controls
          </h1>
          <p className="text-sm mt-xs" style={{ color: "#cbd5e1" }}>
            Manage your career details, LinkedIn &amp; GitHub profiles, mentorship topics, and directory privacy visibility.
          </p>
        </div>

        {successMessage && (
          <div
            className="mb-md"
            style={{
              padding: "1rem",
              borderRadius: "6px",
              background: "#1e293b",
              color: "#93c5fd",
              border: "1px solid #3b82f6",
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
              background: "#450a0a",
              border: "1px solid #dc2626",
              color: "#fca5a5",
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
              background: "#020617",
              border: "1px solid #1e293b",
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
              style={{ width: "88px", height: "88px", border: "3px solid #ea580c" }}
              onError={(e) => {
                (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName + " " + lastName)}&background=ea580c&color=ffffff&bold=true`;
              }}
            />

            <div style={{ flex: 1, minWidth: "220px" }}>
              <div style={{ fontWeight: 700, fontSize: "1.1rem", color: "#ffffff" }}>
                {firstName} {lastName}
              </div>
              <div className="text-xs mt-xs" style={{ color: "#94a3b8" }}>
                {profile?.program || profile?.department?.name || "REVA University"}
                {profile?.section ? ` · Section ${profile.section}` : ""}
                {profile?.batch_year || profile?.batch?.year ? ` · Batch ${profile?.batch_year || profile?.batch?.year}` : ""}
              </div>
              <div className="flex gap-xs mt-sm" style={{ flexWrap: "wrap" }}>
                <span className="badge-claimed">Verified Owner</span>
                {openToMentor && (
                  <span
                    style={{
                      padding: "0.2rem 0.6rem",
                      borderRadius: "4px",
                      background: "#ea580c",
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
            <h3 style={{ fontSize: "1.1rem", marginBottom: "0.9rem", color: "#fb923c" }}>
              1. Career, Role &amp; Links
            </h3>
            <div className="grid grid-cols-2 gap-md">
              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                  Current Company
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Walmart, Capgemini, Stellantis"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                  Job Role / Designation
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. ML Engineer, Software Developer"
                  value={jobRole}
                  onChange={(e) => setJobRole(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                  Current City
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. Bengaluru"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                  Custom Avatar URL (Optional)
                </label>
                <input
                  type="url"
                  className="input-field"
                  placeholder="https://..."
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                  LinkedIn Profile URL
                </label>
                <input
                  type="url"
                  className="input-field"
                  placeholder="https://www.linkedin.com/in/username"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                  GitHub Profile URL
                </label>
                <input
                  type="url"
                  className="input-field"
                  placeholder="https://github.com/username"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>
            </div>

            <div className="mt-md">
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                About / Bio
              </label>
              <textarea
                className="input-field"
                rows={4}
                placeholder="Share your work, tech stack, and advice for juniors..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                style={{ background: "#020617", color: "#ffffff", borderColor: "#334155", resize: "vertical" }}
              />
            </div>
          </div>

          {/* 2. Mentorship Settings */}
          <div
            style={{
              padding: "1.25rem",
              background: "#020617",
              borderRadius: "8px",
              border: openToMentor ? "1px solid #ea580c" : "1px solid #1e293b",
            }}
          >
            <div className="flex items-start gap-md mb-md">
              <input
                type="checkbox"
                id="openToMentor"
                checked={openToMentor}
                onChange={(e) => setOpenToMentor(e.target.checked)}
                style={{ width: "20px", height: "20px", marginTop: "3px", cursor: "pointer", accentColor: "#ea580c" }}
              />
              <label htmlFor="openToMentor" style={{ cursor: "pointer", flex: 1 }}>
                <div style={{ fontWeight: 700, color: "#ffffff" }}>
                  Open to Mentor REVA Students &amp; Juniors
                </div>
                <p className="text-xs mt-xs" style={{ color: "#94a3b8" }}>
                  Displays an &ldquo;Open to Mentor&rdquo; badge and lists you in topic-based mentor searches.
                </p>
              </label>
            </div>

            <div>
              <div className="text-xs font-semibold mb-xs" style={{ color: "#cbd5e1" }}>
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
                        border: selected ? "1px solid #ea580c" : "1px solid #334155",
                        background: selected ? "#ea580c" : "#1e293b",
                        color: "#ffffff",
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
                  style={{ background: "#0f172a", color: "#ffffff", borderColor: "#334155", padding: "0.5rem 0.8rem" }}
                />
                <button
                  type="button"
                  onClick={addCustomTopic}
                  className="btn btn-outline"
                  style={{ background: "#1e293b", color: "#f8fafc", borderColor: "#475569", whiteSpace: "nowrap" }}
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
              background: "#020617",
              borderRadius: "8px",
              border: "1px solid #1e293b",
            }}
          >
            <h3 style={{ fontSize: "1.05rem", marginBottom: "0.85rem", color: "#fb923c" }}>
              3. Tiered Privacy Controls
            </h3>
            <p className="text-xs mb-md" style={{ color: "#94a3b8" }}>
              Phone numbers, Date of Birth, and permanent addresses are strictly masked from all public &amp; peer views.
            </p>

            <div className="flex flex-col gap-sm">
              <label className="flex items-center gap-sm text-sm" style={{ cursor: "pointer", color: "#e2e8f0" }}>
                <input
                  type="checkbox"
                  checked={showCity}
                  onChange={(e) => setShowCity(e.target.checked)}
                  style={{ width: "18px", height: "18px", accentColor: "#3b82f6" }}
                />
                <span>Show City on public directory card ({city || "Unset"})</span>
              </label>

              <label className="flex items-center gap-sm text-sm" style={{ cursor: "pointer", color: "#e2e8f0" }}>
                <input
                  type="checkbox"
                  checked={showPersonalEmail}
                  onChange={(e) => setShowPersonalEmail(e.target.checked)}
                  style={{ width: "18px", height: "18px", accentColor: "#3b82f6" }}
                />
                <span>Show Personal Email to authenticated REVA students/alumni only</span>
              </label>

              <label className="flex items-center gap-sm text-sm" style={{ cursor: "pointer", color: "#e2e8f0" }}>
                <input
                  type="checkbox"
                  checked={showPackage}
                  onChange={(e) => setShowPackage(e.target.checked)}
                  style={{ width: "18px", height: "18px", accentColor: "#3b82f6" }}
                />
                <span>
                  Show Placement Package (LPA) publicly{profile?.package_lpa ? ` (${profile.package_lpa} LPA)` : ""}
                </span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between mt-sm" style={{ flexWrap: "wrap", gap: "1rem" }}>
            <Link
              href={`/alumni/${id}`}
              className="btn btn-outline"
              style={{ background: "#020617", color: "#cbd5e1", borderColor: "#334155" }}
            >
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

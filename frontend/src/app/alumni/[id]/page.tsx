import type { Metadata } from "next";
import { getAlumniProfile, Alumni, getAlumniAvatarUrl, buildGmailComposeUrl } from "@/lib/api";
import { getAlumniSession, getActiveAuthToken } from "@/app/actions";
import Link from "next/link";
import { notFound } from "next/navigation";
import QuickAvatarButton from "./QuickAvatarButton";

export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const numId = parseInt(id, 10);
  if (Number.isNaN(numId)) {
    return { title: "Alumni Profile" };
  }

  try {
    const profile = await getAlumniProfile(numId);
    const displayName = profile.name || `${profile.first_name} ${profile.last_name}`.trim();
    const programTrack = profile.program || profile.department?.name || "REVA University";
    const batchText = profile.batch_year || profile.batch?.year || "Alumni";
    const roleSnippet = profile.job_role && profile.company
      ? `${profile.job_role} at ${profile.company}`
      : profile.company
        ? `Placed at ${profile.company}`
        : `Class of ${batchText}`;
    const desc = `${displayName}${profile.srn ? ` (${profile.srn})` : ""} — ${programTrack} graduate from REVA University. ${roleSnippet}.`.slice(0, 160);

    return {
      title: profile.srn ? `${displayName} (${profile.srn})` : displayName,
      description: desc,
      alternates: { canonical: `/alumni/${numId}` },
      openGraph: {
        title: `${displayName} | REVA AlumniSphere`,
        description: desc,
        url: `https://revagrads.vercel.app/alumni/${numId}`,
        siteName: "REVA AlumniSphere",
        type: "profile",
      },
    };
  } catch {
    return {
      title: "Alumni Profile",
      alternates: { canonical: `/alumni/${numId}` },
    };
  }
}

export default async function AlumniProfilePage({ params }: { params: Promise<{ id: string }> }) {
  let profile: Alumni | null = null;
  const { id } = await params;
  const numId = parseInt(id, 10);
  const authToken = await getActiveAuthToken();

  try {
    profile = await getAlumniProfile(numId, authToken);
  } catch (err: unknown) {
    if (typeof err === "object" && err !== null && "status" in err && (err as { status: number }).status === 404) {
      notFound();
    }
  }

  if (!profile) {
    return (
      <div className="container py-lg text-center" style={{ color: "#991b1b" }}>
        Error loading profile.
      </div>
    );
  }

  const avatarUrl = getAlumniAvatarUrl(profile);
  const alumniSession = await getAlumniSession();
  const displayName = profile.name || `${profile.first_name} ${profile.last_name}`.trim();
  const activeCompany = profile.company || profile.employment_history?.[0]?.company;
  const activeRole = profile.job_role || profile.employment_history?.[0]?.title || profile.linkedin_headline;
  const activeCity = profile.city || profile.location;
  const mentorActive = Boolean(profile.open_to_mentor || profile.is_mentor);

  const isClaimedAlumniOwner = Boolean(
    profile.is_claimed &&
      alumniSession &&
      Number(alumniSession.alumni_id) === numId
  );

  const connectEmail = profile.reva_email || profile.personal_email || profile.email;
  const publicContactEmail = profile.contact_email || profile.contact_gmail;
  const gmailComposeUrl = publicContactEmail
    ? buildGmailComposeUrl(publicContactEmail, displayName)
    : null;
  const claimHref = profile.srn ? `/claim-profile?srn=${encodeURIComponent(profile.srn)}` : "/claim-profile";

  return (
    <div className="container py-lg" style={{ maxWidth: "960px", margin: "0 auto" }}>
      <Link href="/alumni" className="text-sm font-semibold mb-md" style={{ display: "inline-flex", alignItems: "center", gap: "4px", color: "#1e293b" }}>
        &larr; Back to Directory
      </Link>

      <div
        className="card mt-md"
        style={{
          background: "#ffffff",
          color: "#1e293b",
          border: "1px solid #e5e7eb",
          borderTop: "4px solid #e85d04",
          padding: "2rem",
        }}
      >
        <div
          className="flex justify-between items-center mb-lg"
          style={{ borderBottom: "1px solid #e5e7eb", paddingBottom: "1.5rem", flexWrap: "wrap", gap: "1.25rem" }}
        >
          {/* Avatar (only rendered when photo exists) & Identity */}
          <div className="flex items-center gap-md" style={{ flexWrap: "wrap" }}>
            {avatarUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatarUrl}
                alt={displayName}
                className="avatar-circle"
                style={{ width: "92px", height: "92px", border: "3.5px solid #e85d04" }}
              />
            )}

            <div>
              <div className="flex items-center gap-xs" style={{ flexWrap: "wrap" }}>
                <h1 style={{ fontSize: "2rem", margin: 0, color: "#1e293b" }}>{displayName}</h1>
                {profile.srn && (
                  <span
                    style={{
                      padding: "0.22rem 0.65rem",
                      borderRadius: "4px",
                      background: "#1e293b",
                      color: "#ffffff",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      letterSpacing: "0.5px",
                    }}
                  >
                    {profile.srn}
                  </span>
                )}
                {profile.is_claimed && (
                  <span className="badge-claimed">✓ Claimed</span>
                )}
                {mentorActive && (
                  <span
                    style={{
                      padding: "0.22rem 0.65rem",
                      borderRadius: "4px",
                      background: "#e85d04",
                      color: "#ffffff",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                    }}
                  >
                    Open to Mentor
                  </span>
                )}
              </div>

              <p className="text-sm mt-xs" style={{ color: "#475569" }}>
                {profile.program || profile.department?.name || "REVA University"}
                {profile.section ? ` • Section ${profile.section}` : ""}
                {profile.batch_year || profile.batch?.year
                  ? ` • Class of ${profile.batch_year || profile.batch?.year}`
                  : ""}
              </p>

              {(activeCompany || activeRole) && (
                <div className="flex items-center gap-xs mt-xs" style={{ flexWrap: "wrap" }}>
                  {activeRole && (
                    <span className="text-sm font-semibold" style={{ color: "#1e293b" }}>
                      {activeRole}
                    </span>
                  )}
                  {activeCompany && (
                    <Link
                      href={`/alumni?company=${encodeURIComponent(activeCompany)}`}
                      style={{
                        padding: "0.2rem 0.65rem",
                        borderRadius: "4px",
                        background: "#fff7ed",
                        border: "1px solid #fed7aa",
                        color: "#c2410c",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                      }}
                    >
                      {activeCompany}
                    </Link>
                  )}
                  {profile.package_lpa ? (
                    <span className="badge-reva-navy" style={{ fontSize: "0.78rem" }}>
                      {profile.package_lpa} LPA
                    </span>
                  ) : null}
                </div>
              )}

              {activeCity && (
                <div className="text-xs mt-xs" style={{ color: "#64748b" }}>
                  Location: {activeCity}
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-sm" style={{ flexWrap: "wrap" }}>
            {gmailComposeUrl && (
              <a
                href={gmailComposeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{
                  fontSize: "0.86rem",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: "#fff7ed",
                  borderColor: "#fed7aa",
                  color: "#c2410c",
                  fontWeight: 700,
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <span>Gmail</span>
              </a>
            )}

            {connectEmail && !gmailComposeUrl && (
              <a
                href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(connectEmail)}&su=${encodeURIComponent("REVA AlumniSphere Connection")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{ fontSize: "0.86rem" }}
              >
                Email ({connectEmail})
              </a>
            )}

            <a
              href={profile.linkedin_url || `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(displayName + " REVA University")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
              style={{ fontSize: "0.86rem" }}
            >
              LinkedIn
            </a>

            {profile.github_url && (
              <a
                href={profile.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{ fontSize: "0.86rem" }}
              >
                GitHub
              </a>
            )}

            {!profile.is_claimed && (
              <Link href={claimHref} className="btn btn-accent" style={{ fontSize: "0.88rem" }}>
                Claim Profile
              </Link>
            )}

            {isClaimedAlumniOwner && !avatarUrl && (
              <QuickAvatarButton alumniId={profile.id} />
            )}

            {isClaimedAlumniOwner && (
              <Link href={`/alumni/${profile.id}/edit`} className="btn btn-primary" style={{ fontSize: "0.88rem" }}>
                Edit My Profile
              </Link>
            )}
          </div>
        </div>

        {/* About & Bio */}
        {(profile.bio || profile.github_bio) && (
          <div className="mb-lg">
            <h3 className="mb-xs" style={{ fontSize: "1rem", color: "#e85d04" }}>About</h3>
            <p style={{ color: "#334155", lineHeight: 1.65 }}>{profile.bio || profile.github_bio}</p>
          </div>
        )}

        {/* GitHub & LinkedIn Highlights */}
        {(profile.github_username || (profile.linkedin_skills && profile.linkedin_skills.length > 0) || profile.linkedin_experience_summary) && (
          <div className="grid grid-cols-2 gap-lg mb-lg">
            {profile.github_username && (
              <div style={{ padding: "1.25rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
                <div className="flex justify-between items-center mb-xs">
                  <h3 style={{ color: "#1e293b", fontSize: "1.02rem", margin: 0 }}>GitHub Activity</h3>
                  <span className="text-xs font-semibold" style={{ color: "#e85d04" }}>@{profile.github_username}</span>
                </div>
                <div className="flex gap-sm text-xs mb-sm" style={{ color: "#475569", fontWeight: 600 }}>
                  <span>{profile.github_repos_count ?? 0} Public Repos</span>
                  <span>&bull;</span>
                  <span>{profile.github_followers ?? 0} Followers</span>
                </div>
                {profile.github_top_languages && profile.github_top_languages.length > 0 && (
                  <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
                    {profile.github_top_languages.map((lang) => (
                      <span key={lang} className="tag" style={{ fontSize: "0.75rem" }}>
                        {lang}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {((profile.linkedin_skills && profile.linkedin_skills.length > 0) || profile.linkedin_experience_summary) && (
              <div style={{ padding: "1.25rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
                <h3 className="mb-xs" style={{ color: "#1e293b", fontSize: "1.02rem" }}>LinkedIn Highlights</h3>
                {profile.linkedin_experience_summary && (
                  <p className="text-xs mb-sm" style={{ color: "#475569", lineHeight: 1.55 }}>
                    {profile.linkedin_experience_summary}
                  </p>
                )}
                {profile.linkedin_skills && profile.linkedin_skills.length > 0 && (
                  <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
                    {profile.linkedin_skills.map((skill) => (
                      <span
                        key={skill}
                        style={{
                          padding: "0.18rem 0.55rem",
                          borderRadius: "4px",
                          background: "#fff7ed",
                          border: "1px solid #fed7aa",
                          color: "#c2410c",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                        }}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Mentorship Topics */}
        {profile.mentorship_topics && profile.mentorship_topics.length > 0 && (
          <div className="mb-lg">
            <h3 className="mb-xs" style={{ fontSize: "1rem", color: "#e85d04" }}>
              Mentorship Topics
            </h3>
            <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
              {profile.mentorship_topics.map((topic) => (
                <Link
                  key={topic}
                  href={`/alumni?open_to_mentor=true&topic=${encodeURIComponent(topic)}`}
                  style={{
                    padding: "0.3rem 0.75rem",
                    borderRadius: "4px",
                    background: "#f8f9fa",
                    border: "1px solid #e5e7eb",
                    color: "#1e293b",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                  }}
                >
                  {topic}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-lg">
          <div style={{ padding: "1.25rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
            <h3 className="mb-sm" style={{ color: "#1e293b", fontSize: "1.05rem" }}>Career &amp; Experience</h3>
            {profile.employment_history && profile.employment_history.length > 0 ? (
              <div className="flex flex-col gap-md">
                {profile.employment_history.map((job, i) => (
                  <div key={i} className="flex flex-col">
                    <span className="font-semibold" style={{ color: "#1e293b" }}>{job.title}</span>
                    <span style={{ color: "#e85d04", fontSize: "0.9rem", fontWeight: 600 }}>{job.company}</span>
                    <span className="text-xs" style={{ color: "#64748b" }}>
                      {job.start_date || "Recent"} - {job.is_current ? "Present" : job.end_date || "Completed"}
                    </span>
                  </div>
                ))}
              </div>
            ) : activeCompany ? (
              <div className="flex flex-col">
                <span className="font-semibold" style={{ color: "#1e293b" }}>{activeRole || "Placed Graduate"}</span>
                <span style={{ color: "#e85d04", fontSize: "0.9rem", fontWeight: 600 }}>{activeCompany}</span>
              </div>
            ) : (
              <p className="text-sm" style={{ color: "#64748b" }}>No experience listed yet.</p>
            )}
          </div>

          <div style={{ padding: "1.25rem", background: "#f8f9fa", borderRadius: "8px", border: "1px solid #e5e7eb" }}>
            <h3 className="mb-sm" style={{ color: "#1e293b", fontSize: "1.05rem" }}>Academic Background</h3>
            {profile.education_history && profile.education_history.length > 0 ? (
              <div className="flex flex-col gap-md">
                {profile.education_history.map((edu, i) => (
                  <div key={i} className="flex flex-col">
                    <span className="font-semibold" style={{ color: "#1e293b" }}>{edu.institution}</span>
                    <span className="text-sm" style={{ color: "#475569" }}>
                      {edu.degree}, {edu.field_of_study}
                    </span>
                    <span className="text-xs" style={{ color: "#64748b" }}>
                      {edu.start_year || ""} {edu.end_year ? `- ${edu.end_year}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col">
                <span className="font-semibold" style={{ color: "#1e293b" }}>REVA University</span>
                <span className="text-sm" style={{ color: "#475569" }}>
                  {profile.program || profile.department?.name || "School of Engineering"}
                </span>
                {profile.batch_year && (
                  <span className="text-xs" style={{ color: "#64748b" }}>Batch of {profile.batch_year}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Owner-Only Private Summary */}
        {isClaimedAlumniOwner && (
          <div
            className="mt-lg"
            style={{
              padding: "1.25rem",
              background: "#fff7ed",
              borderRadius: "8px",
              border: "1px solid #fed7aa",
            }}
          >
            <h3 className="mb-xs" style={{ color: "#c2410c", fontSize: "0.98rem" }}>
              Private Owner Details (Masked from Public)
            </h3>
            <div className="grid grid-cols-2 gap-sm text-xs" style={{ color: "#334155" }}>
              <div>REVA Email: {profile.reva_email || "N/A"}</div>
              <div>Personal Email: {profile.personal_email || "N/A"}</div>
              <div>Contact No: {profile.contact_no || profile.phone || "N/A"}</div>
              <div>DOB: {profile.dob || "N/A"}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

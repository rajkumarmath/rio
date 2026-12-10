import { getAlumniProfile, Alumni, getAlumniAvatarUrl } from "@/lib/api";
import { getAlumniSession, getActiveAuthToken } from "@/app/actions";
import Link from "next/link";
import { notFound } from "next/navigation";

export const instant = false;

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
    return <div className="container py-lg text-center" style={{ color: "red" }}>Error loading profile.</div>;
  }

  const avatarUrl = getAlumniAvatarUrl(profile);
  const alumniSession = await getAlumniSession();
  const displayName = profile.name || `${profile.first_name} ${profile.last_name}`.trim();
  const activeCompany = profile.company || profile.employment_history?.[0]?.company;
  const activeRole = profile.job_role || profile.employment_history?.[0]?.title;
  const activeCity = profile.city || profile.location;
  const mentorActive = Boolean(profile.open_to_mentor || profile.is_mentor);

  const isClaimedAlumniOwner = Boolean(
    profile.is_claimed &&
    alumniSession &&
    Number(alumniSession.alumni_id) === numId
  );

  const connectEmail = profile.reva_email || profile.personal_email || profile.email;

  return (
    <div className="container py-lg" style={{ maxWidth: "960px", margin: "0 auto" }}>
      <Link href="/alumni" className="text-sm font-semibold mb-md" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
        ← Back to Directory
      </Link>

      <div
        className="card mt-md"
        style={{
          background: "#0f172a",
          color: "#f8fafc",
          border: "1px solid #334155",
          padding: "2rem",
        }}
      >
        <div
          className="flex justify-between items-center mb-lg"
          style={{ borderBottom: "1px solid #1e293b", paddingBottom: "1.5rem", flexWrap: "wrap", gap: "1.25rem" }}
        >
          {/* Avatar & Identity */}
          <div className="flex items-center gap-md" style={{ flexWrap: "wrap" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarUrl}
              alt={displayName}
              className="avatar-circle"
              style={{ width: "92px", height: "92px", border: "3.5px solid #ea580c" }}
            />

            <div>
              <div className="flex items-center gap-xs" style={{ flexWrap: "wrap" }}>
                <h1 style={{ fontSize: "2rem", margin: 0, color: "#ffffff" }}>{displayName}</h1>
                {profile.is_claimed && (
                  <span className="badge-claimed">Verified</span>
                )}
                {mentorActive && (
                  <span
                    style={{
                      padding: "0.22rem 0.65rem",
                      borderRadius: "4px",
                      background: "#ea580c",
                      color: "#ffffff",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                    }}
                  >
                    Open to Mentor
                  </span>
                )}
              </div>

              <p className="text-sm mt-xs" style={{ color: "#cbd5e1" }}>
                {profile.srn ? <strong>{profile.srn} · </strong> : null}
                {profile.program || profile.department?.name || "REVA University"}
                {profile.section ? ` · Section ${profile.section}` : ""}
                {profile.batch_year || profile.batch?.year
                  ? ` · Class of ${profile.batch_year || profile.batch?.year}`
                  : ""}
              </p>

              {(activeCompany || activeRole) && (
                <div className="flex items-center gap-xs mt-xs" style={{ flexWrap: "wrap" }}>
                  {activeRole && (
                    <span className="text-sm font-semibold" style={{ color: "#f8fafc" }}>
                      {activeRole}
                    </span>
                  )}
                  {activeCompany && (
                    <Link
                      href={`/alumni?company=${encodeURIComponent(activeCompany)}`}
                      style={{
                        padding: "0.2rem 0.65rem",
                        borderRadius: "4px",
                        background: "#1e293b",
                        border: "1px solid #334155",
                        color: "#fb923c",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                      }}
                    >
                      {activeCompany}
                    </Link>
                  )}
                  {profile.package_lpa ? (
                    <span
                      style={{
                        padding: "0.2rem 0.6rem",
                        borderRadius: "4px",
                        background: "#020617",
                        border: "1px solid #334155",
                        color: "#93c5fd",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                      }}
                    >
                      {profile.package_lpa} LPA
                    </span>
                  ) : null}
                </div>
              )}

              {activeCity && (
                <div className="text-xs mt-xs" style={{ color: "#94a3b8" }}>
                  Location: {activeCity}
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-sm" style={{ flexWrap: "wrap" }}>
            {connectEmail && (
              <a
                href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(connectEmail)}&su=${encodeURIComponent("REVA AlumniSphere Connection")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{ background: "#020617", color: "#f8fafc", borderColor: "#334155", fontSize: "0.88rem" }}
              >
                Email ({connectEmail})
              </a>
            )}

            <a
              href={profile.linkedin_url || `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(displayName + " REVA University")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
              style={{ background: "#1e293b", color: "#93c5fd", borderColor: "#3b82f6", fontSize: "0.88rem" }}
            >
              LinkedIn
            </a>

            {profile.github_url && (
              <a
                href={profile.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
                style={{ background: "#020617", color: "#e2e8f0", borderColor: "#334155", fontSize: "0.88rem" }}
              >
                GitHub
              </a>
            )}

            {isClaimedAlumniOwner && (
              <Link href={`/alumni/${profile.id}/edit`} className="btn btn-accent" style={{ fontSize: "0.88rem" }}>
                Edit My Profile
              </Link>
            )}
          </div>
        </div>

        {/* Mentorship Topics */}
        {profile.mentorship_topics && profile.mentorship_topics.length > 0 && (
          <div className="mb-lg">
            <h3 className="mb-xs" style={{ fontSize: "1rem", color: "#fb923c" }}>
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
                    background: "#1e293b",
                    border: "1px solid #334155",
                    color: "#f8fafc",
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

        {profile.bio && (
          <div className="mb-lg">
            <h3 className="mb-xs" style={{ fontSize: "1rem", color: "#fb923c" }}>About</h3>
            <p style={{ color: "#cbd5e1", lineHeight: 1.65 }}>{profile.bio}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-lg">
          <div style={{ padding: "1.25rem", background: "#020617", borderRadius: "8px", border: "1px solid #1e293b" }}>
            <h3 className="mb-sm" style={{ color: "#ffffff", fontSize: "1.05rem" }}>Career &amp; Experience</h3>
            {profile.employment_history && profile.employment_history.length > 0 ? (
              <div className="flex flex-col gap-md">
                {profile.employment_history.map((job, i) => (
                  <div key={i} className="flex flex-col">
                    <span className="font-semibold" style={{ color: "#f8fafc" }}>{job.title}</span>
                    <span style={{ color: "#fb923c", fontSize: "0.9rem" }}>{job.company}</span>
                    <span className="text-xs" style={{ color: "#94a3b8" }}>
                      {job.start_date || "Recent"} - {job.is_current ? "Present" : job.end_date || "Completed"}
                    </span>
                  </div>
                ))}
              </div>
            ) : activeCompany ? (
              <div className="flex flex-col">
                <span className="font-semibold" style={{ color: "#f8fafc" }}>{activeRole || "Placed Graduate"}</span>
                <span style={{ color: "#fb923c", fontSize: "0.9rem" }}>{activeCompany}</span>
              </div>
            ) : (
              <p className="text-sm" style={{ color: "#94a3b8" }}>No experience listed yet.</p>
            )}
          </div>

          <div style={{ padding: "1.25rem", background: "#020617", borderRadius: "8px", border: "1px solid #1e293b" }}>
            <h3 className="mb-sm" style={{ color: "#ffffff", fontSize: "1.05rem" }}>Academic Background</h3>
            {profile.education_history && profile.education_history.length > 0 ? (
              <div className="flex flex-col gap-md">
                {profile.education_history.map((edu, i) => (
                  <div key={i} className="flex flex-col">
                    <span className="font-semibold" style={{ color: "#f8fafc" }}>{edu.institution}</span>
                    <span className="text-sm" style={{ color: "#cbd5e1" }}>
                      {edu.degree}, {edu.field_of_study}
                    </span>
                    <span className="text-xs" style={{ color: "#94a3b8" }}>
                      {edu.start_year || ""} {edu.end_year ? `- ${edu.end_year}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col">
                <span className="font-semibold" style={{ color: "#f8fafc" }}>REVA University</span>
                <span className="text-sm" style={{ color: "#cbd5e1" }}>
                  {profile.program || profile.department?.name || "School of Engineering"}
                </span>
                {profile.batch_year && (
                  <span className="text-xs" style={{ color: "#94a3b8" }}>Batch of {profile.batch_year}</span>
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
              background: "#020617",
              borderRadius: "8px",
              border: "1px solid #334155",
            }}
          >
            <h3 className="mb-xs" style={{ color: "#93c5fd", fontSize: "0.98rem" }}>
              Private Owner Details (Masked from Public)
            </h3>
            <div className="grid grid-cols-2 gap-sm text-xs" style={{ color: "#cbd5e1" }}>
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

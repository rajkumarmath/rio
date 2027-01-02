import type { Metadata } from "next";
import Link from "next/link";
import { getAlumni, getAlumniAvatarUrl, Alumni } from "@/lib/api";
import { getActiveAuthToken } from "@/app/actions";

export const instant = false;

export const metadata: Metadata = {
  title: "Alumni Mentorship Hub",
  description:
    "Connect with verified REVA University alumni mentors for career guidance, interview prep, AI and ML specialization, cloud architecture, and higher studies.",
  alternates: { canonical: "/mentorship" },
  openGraph: {
    title: "Alumni Mentorship Hub | REVA AlumniSphere",
    description:
      "Connect with verified REVA University alumni mentors for career guidance, interview prep, AI and ML specialization, cloud architecture, and higher studies.",
    url: "https://revagrads.vercel.app/mentorship",
    siteName: "REVA AlumniSphere",
    type: "website",
  },
};

const MENTOR_TOPICS = [
  "AI/ML",
  "Cloud/DevOps",
  "Placements",
  "Data Science",
  "Full-Stack",
  "System Design",
  "Higher Studies",
  "Interview Prep",
];

export default async function MentorshipHubPage() {
  const authToken = await getActiveAuthToken();
  let mentors: Alumni[] = [];
  try {
    const data = await getAlumni({ open_to_mentor: true, limit: 24 }, authToken);
    mentors = data.items || [];
  } catch (err) {
    console.error("Failed to load mentors:", err);
  }

  return (
    <div className="container py-lg">
      {/* Light Academic Header */}
      <div
        className="card mb-lg text-center"
        style={{
          padding: "3rem 1.5rem",
          background: "#1e293b",
          color: "#ffffff",
          border: "none",
          borderBottom: "4px solid #e85d04",
        }}
      >
        <span className="badge-mentor mb-xs" style={{ display: "inline-block" }}>
          STUDENT &amp; ALUMNI MENTORSHIP PROGRAM
        </span>
        <h1 style={{ fontSize: "2.35rem", marginTop: "0.6rem", color: "#ffffff" }}>
          REVA Alumni Mentorship Hub
        </h1>
        <p className="text-sm" style={{ maxWidth: "700px", margin: "0.75rem auto 1.5rem", lineHeight: 1.6, color: "#cbd5e1" }}>
          Connect 1-on-1 with REVA University graduates across AI/ML, Cloud/DevOps, Placements, and Higher Studies.
        </p>

        <div className="flex justify-center gap-md" style={{ flexWrap: "wrap" }}>
          <Link href="/claim-profile" className="btn btn-accent" style={{ padding: "0.75rem 1.8rem" }}>
            Claim Profile &amp; Volunteer as Mentor
          </Link>
          <Link
            href="/alumni?open_to_mentor=true"
            className="btn"
            style={{ padding: "0.75rem 1.8rem", background: "#ffffff", color: "#1e293b", border: "1px solid #ffffff", fontWeight: 600 }}
          >
            Browse All Mentors
          </Link>
        </div>
      </div>

      {/* Topic Discovery Chips */}
      <div className="mb-lg">
        <h2 style={{ fontSize: "1.35rem", marginBottom: "0.85rem", color: "#1e293b" }}>Discover Mentors by Topic</h2>
        <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
          {MENTOR_TOPICS.map((topic) => (
            <Link
              key={topic}
              href={`/alumni?open_to_mentor=true&topic=${encodeURIComponent(topic)}`}
              className="card"
              style={{
                padding: "0.75rem 1.25rem",
                background: "#ffffff",
                color: "#c2410c",
                border: "1px solid #e5e7eb",
                fontWeight: 600,
                fontSize: "0.9rem",
              }}
            >
              {topic} &rarr;
            </Link>
          ))}
        </div>
      </div>

      {/* Mentors Grid */}
      <div id="mentors-directory">
        <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <h2 style={{ fontSize: "1.4rem", color: "#1e293b" }}>Verified Alumni Mentors</h2>
            <p className="text-secondary text-sm">Alumni who opted in to guide REVA juniors</p>
          </div>
          <Link href="/alumni?open_to_mentor=true" className="text-sm font-semibold" style={{ color: "#e85d04" }}>
            View Full Filtered Directory &rarr;
          </Link>
        </div>

        {mentors.length === 0 ? (
          <div
            className="card text-center py-lg"
            style={{ background: "#ffffff", color: "#64748b", border: "1px solid #e5e7eb" }}
          >
            No mentors opted in yet. Claim your profile to enable the &ldquo;Open to Mentor&rdquo; badge.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-md">
            {mentors.map((alumnus) => {
              const avatar = getAlumniAvatarUrl(alumnus);
              const displayName = alumnus.name || `${alumnus.first_name} ${alumnus.last_name}`.trim();
              const activeCompany = alumnus.company || alumnus.employment_history?.[0]?.company;
              const activeRole = alumnus.job_role || alumnus.employment_history?.[0]?.title;

              return (
                <div
                  key={alumnus.id}
                  className="card flex flex-col justify-between"
                  style={{
                    padding: "1.5rem",
                    background: "#ffffff",
                    color: "#1e293b",
                    border: "1px solid #e5e7eb",
                    borderTop: "3px solid #e85d04",
                  }}
                >
                  <div>
                    <div className="flex items-start gap-md mb-sm">
                      {avatar && (
                        <Link href={`/alumni/${alumnus.id}`} style={{ flexShrink: 0 }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={avatar}
                            alt={displayName}
                            className="avatar-circle"
                            style={{ width: "56px", height: "56px" }}
                          />
                        </Link>
                      )}

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Link href={`/alumni/${alumnus.id}`}>
                          <h3 style={{ fontSize: "1.15rem", margin: 0, color: "#1e293b" }}>
                            {displayName}
                          </h3>
                        </Link>
                        <div className="text-xs mt-xs" style={{ color: "#64748b" }}>
                          {alumnus.program || alumnus.department?.name || "REVA University"}
                          {alumnus.batch_year || alumnus.batch?.year
                            ? ` • Class of ${alumnus.batch_year || alumnus.batch?.year}`
                            : ""}
                        </div>
                        <span className="badge-mentor mt-xs" style={{ fontSize: "0.68rem", padding: "0.18rem 0.5rem" }}>
                          Open to Mentor
                        </span>
                      </div>
                    </div>

                    {(activeCompany || activeRole) && (
                      <div className="mt-xs pt-xs" style={{ borderTop: "1px solid #f1f5f9" }}>
                        {activeRole && <p className="text-sm font-semibold" style={{ color: "#334155" }}>{activeRole}</p>}
                        {activeCompany && (
                          <Link
                            href={`/alumni?company=${encodeURIComponent(activeCompany)}`}
                            className="text-sm"
                            style={{ color: "#e85d04", fontWeight: 600 }}
                          >
                            {activeCompany}
                          </Link>
                        )}
                      </div>
                    )}

                    {alumnus.mentorship_topics && alumnus.mentorship_topics.length > 0 && (
                      <div className="flex gap-xs mt-sm" style={{ flexWrap: "wrap" }}>
                        {alumnus.mentorship_topics.map((t) => (
                          <span
                            key={t}
                            style={{
                              padding: "0.15rem 0.5rem",
                              borderRadius: "4px",
                              background: "#f8f9fa",
                              border: "1px solid #e5e7eb",
                              color: "#334155",
                              fontSize: "0.72rem",
                            }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-md pt-xs flex justify-between items-center text-xs" style={{ borderTop: "1px solid #f1f5f9", color: "#64748b" }}>
                    <span>{alumnus.city || alumnus.location || "REVA Alumni Mentor"}</span>
                    <Link href={`/alumni/${alumnus.id}`} className="font-semibold text-sm" style={{ color: "#e85d04" }}>
                      View Mentor Profile &rarr;
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

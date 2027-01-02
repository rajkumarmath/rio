import type { Metadata } from "next";
import Link from "next/link";
import { getAlumni, AlumniPaginatedResponse, getAlumniAvatarUrl, buildGmailComposeUrl } from "@/lib/api";
import { getActiveAuthToken } from "@/app/actions";
import PaginationBar from "@/components/PaginationBar";
import SearchForm from "./SearchForm";

export const instant = false;

export const metadata: Metadata = {
  title: "Alumni Directory",
  description:
    "Browse and search REVA University graduate cohorts by batch year, program, section, company, city, and mentorship availability in the alumni directory.",
  alternates: { canonical: "/alumni" },
  openGraph: {
    title: "Alumni Directory | REVA AlumniSphere",
    description:
      "Browse and search REVA University graduate cohorts by batch year, program, section, company, city, and mentorship availability in the alumni directory.",
    url: "https://revagrads.vercel.app/alumni",
    siteName: "REVA AlumniSphere",
    type: "website",
  },
};

const VALID_LIMITS = [12, 24, 48, 96];

export default async function AlumniDirectory({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const page = typeof sp.page === "string" ? Math.max(1, parseInt(sp.page, 10) || 1) : 1;
  const rawLimit = typeof sp.limit === "string" ? parseInt(sp.limit, 10) : 12;
  const limit = VALID_LIMITS.includes(rawLimit) ? rawLimit : 12;

  const search = typeof sp.search === "string" ? sp.search : typeof sp.q === "string" ? sp.q : "";
  const year = typeof sp.year === "string" ? sp.year : "";
  const program = typeof sp.program === "string" ? sp.program : "";
  const department = typeof sp.department === "string" ? sp.department : "";
  const section = typeof sp.section === "string" ? sp.section : "";
  const company = typeof sp.company === "string" ? sp.company : "";
  const designation = typeof sp.designation === "string" ? sp.designation : "";
  const location = typeof sp.location === "string" ? sp.location : "";
  const topic = typeof sp.topic === "string" ? sp.topic : "";
  const sort = typeof sp.sort === "string" ? sp.sort : "";
  const min_package = typeof sp.min_package === "string" ? sp.min_package : "";
  const open_to_mentor =
    sp.open_to_mentor === "true" || sp.is_mentor === "true" ? true : undefined;

  const authToken = await getActiveAuthToken();

  let data: AlumniPaginatedResponse | null = null;
  let error: string | null = null;

  try {
    data = await getAlumni(
      {
        page,
        limit,
        search,
        year,
        program,
        department,
        section,
        company,
        designation,
        location,
        topic,
        sort,
        min_package,
        ...(open_to_mentor !== undefined ? { open_to_mentor } : {}),
      },
      authToken
    );
  } catch (err: unknown) {
    error = err instanceof Error ? err.message : "Failed to load alumni directory. Please try again later.";
  }

  const queryParams: Record<string, string | undefined> = {
    search: search || undefined,
    year: year || undefined,
    program: program || undefined,
    department: department || undefined,
    section: section || undefined,
    company: company || undefined,
    designation: designation || undefined,
    location: location || undefined,
    topic: topic || undefined,
    sort: sort || undefined,
    min_package: min_package || undefined,
    open_to_mentor: open_to_mentor ? "true" : undefined,
  };

  return (
    <div className="container py-lg">
      {/* Top Header */}
      <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <span className="badge-reva-navy mb-xs">REVA UNIVERSITY NETWORK</span>
          <h1 style={{ fontSize: "2.25rem", marginTop: "0.35rem" }}>Alumni Directory</h1>
          <p className="text-secondary text-sm mt-xs">
            Discover REVA graduates across programs, recruiting partners, and mentorship topics.
          </p>
        </div>
        <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
          <Link href="/analytics" className="btn btn-outline">
            Placement Analytics
          </Link>
          <Link href="/claim-profile" className="btn btn-accent">
            Claim Profile (SRN + OTP)
          </Link>
        </div>
      </div>

      {(sort === "package_desc" || min_package) && (
        <div
          className="card mb-md flex items-center justify-between"
          style={{
            padding: "0.85rem 1.25rem",
            background: "#fff7ed",
            border: "1px solid #fed7aa",
            flexWrap: "wrap",
            gap: "0.5rem",
          }}
        >
          <span className="text-sm" style={{ color: "#1e293b" }}>
            Showing highest placement package achievers first
            {min_package ? (
              <>
                {" "}
                (&ge; <strong style={{ color: "#c2410c" }}>{min_package} LPA</strong>)
              </>
            ) : null}
          </span>
          <Link href={`/alumni?limit=${limit}`} className="text-xs font-semibold" style={{ color: "#1e293b" }}>
            Clear Package Sort &times;
          </Link>
        </div>
      )}

      {company && (
        <div
          className="card mb-md flex items-center justify-between"
          style={{
            padding: "0.8rem 1.25rem",
            background: "#fff7ed",
            border: "1px solid #fed7aa",
          }}
        >
          <span className="text-sm" style={{ color: "#1e293b" }}>
            Filtering alumni working at <strong style={{ color: "#e85d04" }}>{company}</strong>
          </span>
          <Link href={`/alumni?limit=${limit}`} className="text-xs font-semibold" style={{ color: "#1e293b" }}>
            Clear Company Filter &times;
          </Link>
        </div>
      )}

      <div className="grid gap-lg layout-sidebar-grid">
        <aside>
          <div className="card" style={{ position: "sticky", top: "92px", background: "#ffffff" }}>
            <h2 className="mb-md" style={{ fontSize: "1.15rem", color: "#1e293b" }}>Directory Filters</h2>
            <SearchForm initial={sp} pageSize={limit} />
          </div>
        </aside>

        <main>
          {error && (
            <div
              className="card text-center"
              style={{ color: "#991b1b", background: "#fee2e2", borderColor: "#dc2626" }}
            >
              {error}
            </div>
          )}

          {data && data.items.length === 0 && !error && (
            <div className="card text-center text-secondary py-lg">
              No alumni records match your active filters.
            </div>
          )}

          {data && data.items.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-md">
                {data.items.map((alumnus, idx) => {
                  const avatarUrl = getAlumniAvatarUrl(alumnus);
                  const displayName = alumnus.name || `${alumnus.first_name} ${alumnus.last_name}`.trim();
                  const currEmp = alumnus.employment_history?.[0];
                  const activeCompany = alumnus.company || currEmp?.company;
                  const activeRole = alumnus.job_role || currEmp?.title || alumnus.linkedin_headline;
                  const activeCity = alumnus.city || alumnus.location;
                  const batchYr = alumnus.batch_year || alumnus.batch?.year;
                  const programLabel = alumnus.program || alumnus.department?.code || alumnus.department?.name || "REVA University";
                  const mentorActive = Boolean(alumnus.open_to_mentor || alumnus.is_mentor);
                  const displayBio = alumnus.bio || alumnus.github_bio || alumnus.linkedin_experience_summary;
                  const techChips = (
                    alumnus.github_top_languages && alumnus.github_top_languages.length > 0
                      ? alumnus.github_top_languages
                      : alumnus.linkedin_skills && alumnus.linkedin_skills.length > 0
                        ? alumnus.linkedin_skills
                        : alumnus.mentorship_topics || []
                  ).slice(0, 3);
                  const claimHref = alumnus.srn
                    ? `/claim-profile?srn=${encodeURIComponent(alumnus.srn)}`
                    : "/claim-profile";
                  const contactEmail = alumnus.contact_email || alumnus.contact_gmail;
                  const gmailUrl = contactEmail
                    ? buildGmailComposeUrl(contactEmail, displayName)
                    : null;

                  return (
                    <div
                      key={alumnus.id}
                      className="card flex flex-col justify-between"
                      style={{
                        height: "100%",
                        padding: 0,
                        overflow: "hidden",
                        background: "#ffffff",
                        border: "1px solid #e5e7eb",
                      }}
                    >
                      {/* Top Accent Bar in REVA Saffron Orange (#E85D04) or Academic Gold (#D97706) */}
                      <div
                        style={{
                          height: "4px",
                          width: "100%",
                          background: activeCompany
                            ? "linear-gradient(90deg, #e85d04, #c2410c)"
                            : "linear-gradient(90deg, #d97706, #e85d04)",
                        }}
                      />

                      <div style={{ padding: "1.25rem", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.9rem" }}>
                        <div>
                          {/* Header: Avatar (only when real photo added) + Name + SRN Pill + Program/Section/Batch */}
                          <div className="flex items-start gap-sm">
                            {avatarUrl && (
                              <Link href={`/alumni/${alumnus.id}`} style={{ flexShrink: 0, position: "relative" }}>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={avatarUrl}
                                  alt={displayName}
                                  className="avatar-circle"
                                  style={{
                                    width: "56px",
                                    height: "56px",
                                    border: alumnus.is_claimed
                                      ? "2.5px solid #1e293b"
                                      : "2.5px solid #e85d04",
                                  }}
                                />
                              </Link>
                            )}

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className="flex justify-between items-start gap-xs" style={{ flexWrap: "wrap" }}>
                                <Link href={`/alumni/${alumnus.id}`}>
                                  <h3 style={{ fontSize: "1.08rem", color: "#1e293b", margin: 0 }}>
                                    {displayName}
                                  </h3>
                                </Link>

                                {alumnus.srn && (
                                  <span
                                    style={{
                                      padding: "0.18rem 0.55rem",
                                      borderRadius: "4px",
                                      background: "#1e293b",
                                      color: "#ffffff",
                                      fontSize: "0.72rem",
                                      fontWeight: 700,
                                      letterSpacing: "0.5px",
                                    }}
                                  >
                                    {alumnus.srn}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-xs mt-xs" style={{ flexWrap: "wrap" }}>
                                <span className="tag" style={{ fontSize: "0.7rem", padding: "0.15rem 0.5rem" }}>
                                  {programLabel}
                                  {alumnus.section ? ` • Sec ${alumnus.section}` : ""}
                                  {batchYr ? ` • Batch ${batchYr}` : ""}
                                </span>

                                {mentorActive && (
                                  <span className="badge-mentor" style={{ fontSize: "0.68rem", padding: "0.15rem 0.48rem" }}>
                                    Open to Mentor
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Career & Academic Detail Block */}
                          <div
                            className="mt-sm"
                            style={{
                              padding: "0.85rem",
                              borderRadius: "8px",
                              background: "#f8f9fa",
                              border: "1px solid #e5e7eb",
                            }}
                          >
                            {activeCompany ? (
                              <div>
                                <div className="flex items-center justify-between gap-xs" style={{ flexWrap: "wrap" }}>
                                  <Link
                                    href={`/alumni?company=${encodeURIComponent(activeCompany)}&limit=${limit}`}
                                    title={`Filter all alumni at ${activeCompany}`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "5px",
                                      padding: "0.22rem 0.65rem",
                                      borderRadius: "4px",
                                      background: "#fff7ed",
                                      border: "1px solid #fed7aa",
                                      color: "#c2410c",
                                      fontSize: "0.8rem",
                                      fontWeight: 700,
                                    }}
                                  >
                                    {activeCompany}
                                  </Link>

                                  {alumnus.package_lpa ? (
                                    <span className="badge-reva-navy" style={{ fontSize: "0.7rem" }}>
                                      {alumnus.package_lpa} LPA
                                    </span>
                                  ) : (
                                    <span className="text-xs" style={{ color: "#64748b" }}>
                                      Class of {batchYr || 2026}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-semibold mt-xs" style={{ color: "#1e293b" }}>
                                  {activeRole || "Graduate Engineer / Placed"}
                                </div>
                                {displayBio && (
                                  <p
                                    className="text-xs mt-xs"
                                    style={{
                                      color: "#64748b",
                                      display: "-webkit-box",
                                      WebkitLineClamp: 2,
                                      WebkitBoxOrient: "vertical",
                                      overflow: "hidden",
                                    }}
                                  >
                                    {displayBio}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div>
                                <div className="flex items-center justify-between gap-xs" style={{ flexWrap: "wrap" }}>
                                  <span
                                    style={{
                                      display: "inline-block",
                                      padding: "0.2rem 0.6rem",
                                      borderRadius: "4px",
                                      background: "#fef3c7",
                                      border: "1px solid #fde68a",
                                      color: "#92400e",
                                      fontSize: "0.74rem",
                                      fontWeight: 700,
                                    }}
                                  >
                                    B.Tech {batchYr || "Final Year"} &bull; Open to Opportunities
                                  </span>
                                </div>
                                {activeRole && (
                                  <div className="text-xs font-semibold mt-xs" style={{ color: "#1e293b" }}>
                                    {activeRole}
                                  </div>
                                )}
                                <p
                                  className="text-xs mt-xs"
                                  style={{
                                    color: "#64748b",
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                  }}
                                >
                                  {displayBio || `B.Tech ${programLabel} Cohort • Preparing for software engineering & AI roles`}
                                </p>
                              </div>
                            )}
                          </div>

                          {/* Tech Stack, Mentorship & Social / Gmail Snapshot Row */}
                          {(techChips.length > 0 ||
                            (alumnus.github_repos_count !== null && alumnus.github_repos_count !== undefined) ||
                            alumnus.linkedin_url ||
                            alumnus.github_url ||
                            gmailUrl) && (
                            <div className="flex items-center justify-between gap-xs mt-sm" style={{ flexWrap: "wrap" }}>
                              <div className="flex items-center gap-xs" style={{ flexWrap: "wrap" }}>
                                {alumnus.github_repos_count !== null && alumnus.github_repos_count !== undefined && (
                                  <span
                                    style={{
                                      padding: "0.14rem 0.48rem",
                                      borderRadius: "4px",
                                      background: "#1e293b",
                                      color: "#ffffff",
                                      fontSize: "0.68rem",
                                      fontWeight: 700,
                                    }}
                                  >
                                    {alumnus.github_repos_count} Repos
                                  </span>
                                )}
                                {techChips.map((chip) => (
                                  <span
                                    key={chip}
                                    className="tag"
                                    style={{ fontSize: "0.68rem", padding: "0.14rem 0.45rem" }}
                                  >
                                    {chip}
                                  </span>
                                ))}
                              </div>

                              <div className="flex items-center gap-xs">
                                {gmailUrl && (
                                  <a
                                    href={gmailUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={`Connect via Gmail (${contactEmail})`}
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      height: "28px",
                                      padding: "0 0.5rem",
                                      borderRadius: "6px",
                                      background: "#fff7ed",
                                      border: "1px solid #fed7aa",
                                      color: "#c2410c",
                                      fontSize: "0.72rem",
                                      fontWeight: 700,
                                    }}
                                  >
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                      <rect x="2" y="4" width="20" height="16" rx="2" />
                                      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                    </svg>
                                    <span>Gmail</span>
                                  </a>
                                )}
                                {alumnus.linkedin_url && (
                                  <a
                                    href={alumnus.linkedin_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="LinkedIn Profile"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      width: "28px",
                                      height: "28px",
                                      borderRadius: "6px",
                                      background: "#f8f9fa",
                                      border: "1px solid #cbd5e1",
                                      color: "#1e293b",
                                    }}
                                  >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                      <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                                    </svg>
                                  </a>
                                )}
                                {alumnus.github_url && (
                                  <a
                                    href={alumnus.github_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="GitHub Profile"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      width: "28px",
                                      height: "28px",
                                      borderRadius: "6px",
                                      background: "#f8f9fa",
                                      border: "1px solid #cbd5e1",
                                      color: "#1e293b",
                                    }}
                                  >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                                    </svg>
                                  </a>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Card Footer (Location + Claimed/Claim ID + View Profile) */}
                        <div
                          className="flex justify-between items-center pt-xs"
                          style={{ borderTop: "1px solid #f1f5f9", flexWrap: "wrap", gap: "0.5rem" }}
                        >
                          <div className="flex items-center gap-xs text-xs" style={{ color: "#64748b", flexWrap: "wrap" }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                              <circle cx="12" cy="10" r="3"></circle>
                            </svg>
                            <span>{activeCity || "Bengaluru"}</span>
                            {sort === "package_desc" && page === 1 && idx === 0 && (
                              <span
                                style={{
                                  marginLeft: "4px",
                                  padding: "0.12rem 0.48rem",
                                  borderRadius: "4px",
                                  background: "#fff7ed",
                                  border: "1px solid #fdba74",
                                  color: "#c2410c",
                                  fontSize: "0.68rem",
                                  fontWeight: 700,
                                }}
                              >
                                Top Package Offer
                              </span>
                            )}
                            {alumnus.is_claimed && (
                              <span
                                style={{
                                  marginLeft: "4px",
                                  padding: "0.12rem 0.48rem",
                                  borderRadius: "4px",
                                  background: "#fef3c7",
                                  border: "1px solid #fde68a",
                                  color: "#92400e",
                                  fontSize: "0.68rem",
                                  fontWeight: 700,
                                }}
                              >
                                ✓ Claimed
                              </span>
                            )}
                            {!alumnus.is_claimed && (
                              <span
                                style={{
                                  marginLeft: "4px",
                                  padding: "0.12rem 0.48rem",
                                  borderRadius: "4px",
                                  background: "#f1f5f9",
                                  border: "1px solid #cbd5e1",
                                  color: "#475569",
                                  fontSize: "0.68rem",
                                  fontWeight: 600,
                                }}
                              >
                                Pending Consent
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-xs" style={{ flexWrap: "wrap" }}>
                            {!alumnus.is_claimed && (
                              <Link
                                href={claimHref}
                                className="text-xs font-semibold"
                                style={{
                                  padding: "0.35rem 0.65rem",
                                  borderRadius: "6px",
                                  background: "#e85d04",
                                  border: "1px solid #c2410c",
                                  color: "#ffffff",
                                }}
                              >
                                Claim ID
                              </Link>
                            )}
                            <Link
                              href={`/alumni/${alumnus.id}`}
                              className="text-xs font-semibold"
                              style={{
                                padding: "0.35rem 0.7rem",
                                borderRadius: "6px",
                                background: "#fff7ed",
                                border: "1px solid #fed7aa",
                                color: "#c2410c",
                              }}
                            >
                              View Profile &rarr;
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <PaginationBar
                basePath="/alumni"
                currentPage={data.page}
                totalPages={data.total_pages ?? data.pages}
                totalItems={data.total}
                pageSize={data.limit ?? limit}
                pageSizeOptions={VALID_LIMITS}
                pageSizeLabel="Cards per page"
                queryParams={queryParams}
              />
            </>
          )}
        </main>
      </div>
    </div>
  );
}

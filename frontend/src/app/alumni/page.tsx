import Link from "next/link";
import { getAlumni, AlumniPaginatedResponse, getAlumniAvatarUrl } from "@/lib/api";
import { getActiveAuthToken } from "@/app/actions";
import PaginationBar from "@/components/PaginationBar";
import SearchForm from "./SearchForm";

export const instant = false;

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

      {company && (
        <div
          className="card mb-md flex items-center justify-between"
          style={{
            padding: "0.8rem 1.25rem",
            background: "#16223a",
            border: "1px solid rgba(243, 112, 33, 0.45)",
          }}
        >
          <span className="text-sm">
            Filtering alumni working at <strong style={{ color: "#f37021" }}>{company}</strong>
          </span>
          <Link href={`/alumni?limit=${limit}`} className="text-xs font-semibold" style={{ color: "#38bdf8" }}>
            Clear Company Filter ×
          </Link>
        </div>
      )}

      <div className="grid gap-lg layout-sidebar-grid">
        <aside>
          <div className="card" style={{ position: "sticky", top: "92px", background: "#0e172a" }}>
            <h2 className="mb-md" style={{ fontSize: "1.15rem" }}>Directory Filters</h2>
            <SearchForm initial={sp} pageSize={limit} />
          </div>
        </aside>

        <main>
          {error && (
            <div
              className="card text-center"
              style={{ color: "#fca5a5", background: "rgba(127, 29, 29, 0.25)", borderColor: "#ef4444" }}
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
                {data.items.map((alumnus) => {
                  const avatarUrl = getAlumniAvatarUrl(alumnus);
                  const displayName = alumnus.name || `${alumnus.first_name} ${alumnus.last_name}`.trim();
                  const currEmp = alumnus.employment_history?.[0];
                  const activeCompany = alumnus.company || currEmp?.company;
                  const activeRole = alumnus.job_role || currEmp?.title;
                  const activeCity = alumnus.city || alumnus.location;
                  const batchYr = alumnus.batch_year || alumnus.batch?.year;
                  const programLabel = alumnus.program || alumnus.department?.code || alumnus.department?.name || "REVA University";
                  const mentorActive = Boolean(alumnus.open_to_mentor || alumnus.is_mentor);

                  return (
                    <div
                      key={alumnus.id}
                      className="card flex flex-col justify-between"
                      style={{
                        height: "100%",
                        padding: 0,
                        overflow: "hidden",
                        background: "#0e172a",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                      }}
                    >
                      {/* Top Accent Bar in REVA Saffron Orange (#F37021) or Academic Gold (#F59E0B) */}
                      <div
                        style={{
                          height: "4px",
                          width: "100%",
                          background: activeCompany
                            ? "linear-gradient(90deg, #f37021, #d95d14)"
                            : "linear-gradient(90deg, #f59e0b, #f37021)",
                        }}
                      />

                      <div style={{ padding: "1.25rem", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.95rem" }}>
                        <div>
                          {/* Header: Avatar + Name + SRN Pill + Program/Section */}
                          <div className="flex items-start gap-sm">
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
                                    ? "2.5px solid #2563eb"
                                    : "2.5px solid #f37021",
                                }}
                              />
                            </Link>

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className="flex justify-between items-start gap-xs" style={{ flexWrap: "wrap" }}>
                                <Link href={`/alumni/${alumnus.id}`}>
                                  <h3 style={{ fontSize: "1.08rem", color: "#f8fafc", margin: 0 }}>
                                    {displayName}
                                  </h3>
                                </Link>

                                {alumnus.srn && (
                                  <span
                                    style={{
                                      padding: "0.15rem 0.5rem",
                                      borderRadius: "4px",
                                      background: "rgba(56, 189, 248, 0.14)",
                                      border: "1px solid rgba(56, 189, 248, 0.35)",
                                      color: "#38bdf8",
                                      fontSize: "0.7rem",
                                      fontWeight: 700,
                                      letterSpacing: "0.4px",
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
                                </span>

                                {alumnus.is_claimed && (
                                  <span className="badge-claimed" style={{ fontSize: "0.68rem", padding: "0.15rem 0.48rem" }}>
                                    Verified
                                  </span>
                                )}

                                {mentorActive && (
                                  <span className="badge-mentor" style={{ fontSize: "0.68rem", padding: "0.15rem 0.48rem" }}>
                                    Open to Mentor
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Status & Career Block — Never Blank */}
                          <div
                            className="mt-sm"
                            style={{
                              padding: "0.85rem",
                              borderRadius: "8px",
                              background: "#16223a",
                              border: "1px solid rgba(255, 255, 255, 0.06)",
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
                                      background: "rgba(243, 112, 33, 0.18)",
                                      border: "1px solid rgba(243, 112, 33, 0.5)",
                                      color: "#fb923c",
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
                                    <span className="text-xs" style={{ color: "#94a3b8" }}>
                                      Class of {batchYr || 2026}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-semibold mt-xs" style={{ color: "#e2e8f0" }}>
                                  {activeRole || "Graduate Engineer / Placed"}
                                </div>
                              </div>
                            ) : (
                              <div>
                                <div className="flex items-center justify-between gap-xs" style={{ flexWrap: "wrap" }}>
                                  <span
                                    style={{
                                      display: "inline-block",
                                      padding: "0.2rem 0.6rem",
                                      borderRadius: "4px",
                                      background: "rgba(245, 158, 11, 0.14)",
                                      border: "1px solid rgba(245, 158, 11, 0.42)",
                                      color: "#fbbf24",
                                      fontSize: "0.74rem",
                                      fontWeight: 700,
                                    }}
                                  >
                                    Class of {batchYr || 2026} &bull; Open to Opportunities
                                  </span>
                                </div>
                                <p
                                  className="text-xs mt-xs"
                                  style={{
                                    color: "#94a3b8",
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                  }}
                                >
                                  {alumnus.bio || `B.Tech ${programLabel} Cohort • Preparing for software engineering & AI roles`}
                                </p>
                              </div>
                            )}
                          </div>

                          {/* Mentorship Topics + Quick Social Links */}
                          {((alumnus.mentorship_topics && alumnus.mentorship_topics.length > 0) ||
                            alumnus.linkedin_url ||
                            alumnus.github_url) && (
                            <div className="flex items-center justify-between gap-xs mt-sm" style={{ flexWrap: "wrap" }}>
                              <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
                                {alumnus.mentorship_topics?.slice(0, 3).map((t) => (
                                  <Link
                                    key={t}
                                    href={`/alumni?open_to_mentor=true&topic=${encodeURIComponent(t)}&limit=${limit}`}
                                    className="tag"
                                    style={{ fontSize: "0.68rem", padding: "0.14rem 0.45rem" }}
                                  >
                                    {t}
                                  </Link>
                                ))}
                              </div>

                              <div className="flex items-center gap-xs">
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
                                      background: "#090d16",
                                      border: "1px solid rgba(56, 189, 248, 0.35)",
                                      color: "#38bdf8",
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
                                      background: "#090d16",
                                      border: "1px solid rgba(255, 255, 255, 0.16)",
                                      color: "#f8fafc",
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

                        {/* Card Footer */}
                        <div
                          className="flex justify-between items-center pt-xs"
                          style={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)" }}
                        >
                          <div className="flex items-center gap-xs text-xs" style={{ color: "#94a3b8" }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                              <circle cx="12" cy="10" r="3"></circle>
                            </svg>
                            <span>{activeCity || "Bengaluru"}</span>
                          </div>

                          <Link
                            href={`/alumni/${alumnus.id}`}
                            className="text-xs font-semibold"
                            style={{
                              padding: "0.35rem 0.75rem",
                              borderRadius: "6px",
                              background: "rgba(234, 88, 12, 0.14)",
                              border: "1px solid rgba(249, 115, 22, 0.35)",
                              color: "#fb923c",
                            }}
                          >
                            View Full Profile →
                          </Link>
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

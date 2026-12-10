import Link from "next/link";
import { getAlumni, AlumniPaginatedResponse, getAlumniAvatarUrl } from "@/lib/api";
import { getActiveAuthToken } from "@/app/actions";
import SearchForm from "./SearchForm";

export const instant = false;

function buildDirectoryUrl(
  sp: Record<string, string | string[] | undefined>,
  nextPage: number
): string {
  const params = new URLSearchParams();
  Object.entries(sp).forEach(([k, v]) => {
    if (k !== "page" && typeof v === "string" && v.trim() !== "") {
      params.append(k, v);
    }
  });
  params.set("page", String(nextPage));
  return `/alumni?${params.toString()}`;
}

export default async function AlumniDirectory({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const page = typeof sp.page === "string" ? Math.max(1, parseInt(sp.page, 10) || 1) : 1;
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
        limit: 12,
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

  return (
    <div className="container py-lg">
      <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "2.2rem" }}>Alumni Directory</h1>
          <p className="text-secondary text-sm mt-xs">
            Filter verified REVA graduates by company, program, section, or mentorship topic.
          </p>
        </div>
        <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
          <Link href="/analytics" className="btn btn-outline" style={{ fontWeight: 600 }}>
            Placement Analytics
          </Link>
          <Link
            href="/claim-profile"
            className="btn btn-accent flex items-center gap-xs"
            style={{ fontWeight: 600 }}
          >
            Claim Profile (SRN + OTP)
          </Link>
        </div>
      </div>

      {company && (
        <div
          className="mb-md flex items-center justify-between"
          style={{
            padding: "0.75rem 1.25rem",
            background: "#0f172a",
            color: "#f8fafc",
            borderRadius: "8px",
            border: "1px solid #334155",
          }}
        >
          <span className="text-sm">
            Filtering alumni working at <strong style={{ color: "#fb923c" }}>{company}</strong>
          </span>
          <Link href="/alumni" className="text-xs font-semibold" style={{ color: "#93c5fd" }}>
            Clear Company Filter ×
          </Link>
        </div>
      )}

      <div className="grid gap-lg layout-sidebar-grid">
        <aside>
          <div
            className="card"
            style={{
              position: "sticky",
              top: "90px",
              background: "#0f172a",
              color: "#f8fafc",
              border: "1px solid #334155",
            }}
          >
            <h2 className="mb-md" style={{ fontSize: "1.2rem", color: "#ffffff" }}>
              Directory Filters
            </h2>
            <SearchForm initial={sp} />
          </div>
        </aside>

        <main>
          {error && (
            <div className="card text-center" style={{ color: "#dc2626" }}>
              {error}
            </div>
          )}

          {data && data.items.length === 0 && !error && (
            <div
              className="card text-center py-lg"
              style={{ background: "#0f172a", color: "#cbd5e1", border: "1px solid #334155" }}
            >
              No alumni records match your active filters.
            </div>
          )}

          {data && data.items.length > 0 && (
            <>
              <div className="mb-sm text-xs text-secondary font-semibold">
                Showing {data.items.length} of {data.total} alumni records
              </div>

              <div className="grid grid-cols-2 gap-md">
                {data.items.map((alumnus) => {
                  const avatarUrl = getAlumniAvatarUrl(alumnus);
                  const displayName = alumnus.name || `${alumnus.first_name} ${alumnus.last_name}`.trim();
                  const currEmp = alumnus.employment_history?.[0];
                  const activeCompany = alumnus.company || currEmp?.company;
                  const activeRole = alumnus.job_role || currEmp?.title;
                  const activeCity = alumnus.city || alumnus.location;
                  const mentorActive = Boolean(alumnus.open_to_mentor || alumnus.is_mentor);

                  return (
                    <div
                      key={alumnus.id}
                      className="card flex flex-col justify-between"
                      style={{
                        height: "100%",
                        padding: "1.35rem",
                        background: "#0f172a",
                        color: "#f8fafc",
                        border: "1px solid #1e293b",
                      }}
                    >
                      <div>
                        {/* Header */}
                        <div className="flex items-start gap-md mb-sm">
                          <Link href={`/alumni/${alumnus.id}`} style={{ flexShrink: 0 }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={avatarUrl}
                              alt={displayName}
                              className="avatar-circle"
                              style={{ width: "54px", height: "54px", border: "2.5px solid #ea580c" }}
                            />
                          </Link>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <Link href={`/alumni/${alumnus.id}`}>
                              <h3 style={{ fontSize: "1.1rem", color: "#ffffff", margin: 0 }}>
                                {displayName}
                              </h3>
                            </Link>

                            <div className="text-xs mt-xs" style={{ color: "#94a3b8" }}>
                              {alumnus.srn ? <span>{alumnus.srn} · </span> : null}
                              {alumnus.program || alumnus.department?.name || "REVA University"}
                              {alumnus.section ? ` · Sec ${alumnus.section}` : ""}
                              {alumnus.batch_year || alumnus.batch?.year
                                ? ` '${String(alumnus.batch_year || alumnus.batch?.year).slice(2)}`
                                : ""}
                            </div>

                            <div className="flex items-center gap-xs mt-xs" style={{ flexWrap: "wrap" }}>
                              {alumnus.is_claimed && (
                                <span
                                  style={{
                                    padding: "0.15rem 0.5rem",
                                    borderRadius: "4px",
                                    background: "#1e3a8a",
                                    color: "#dbeafe",
                                    fontSize: "0.68rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  Verified
                                </span>
                              )}
                              {mentorActive && (
                                <span
                                  style={{
                                    padding: "0.15rem 0.5rem",
                                    borderRadius: "4px",
                                    background: "#ea580c",
                                    color: "#ffffff",
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                  }}
                                >
                                  Open to Mentor
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Clickable Company Badge + Role */}
                        {(activeCompany || activeRole) && (
                          <div
                            className="mt-sm pt-xs"
                            style={{ borderTop: "1px solid #1e293b" }}
                          >
                            {activeRole && (
                              <div className="text-sm font-semibold" style={{ color: "#e2e8f0" }}>
                                {activeRole}
                              </div>
                            )}
                            {activeCompany && (
                              <div className="flex items-center gap-xs mt-xs" style={{ flexWrap: "wrap" }}>
                                <Link
                                  href={`/alumni?company=${encodeURIComponent(activeCompany)}`}
                                  title={`Filter alumni at ${activeCompany}`}
                                  style={{
                                    display: "inline-block",
                                    padding: "0.2rem 0.6rem",
                                    borderRadius: "4px",
                                    background: "#1e293b",
                                    border: "1px solid #334155",
                                    color: "#fb923c",
                                    fontSize: "0.78rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  {activeCompany}
                                </Link>

                                {alumnus.package_lpa ? (
                                  <span
                                    style={{
                                      padding: "0.2rem 0.5rem",
                                      borderRadius: "4px",
                                      background: "#020617",
                                      border: "1px solid #334155",
                                      color: "#93c5fd",
                                      fontSize: "0.72rem",
                                      fontWeight: 600,
                                    }}
                                  >
                                    {alumnus.package_lpa} LPA
                                  </span>
                                ) : null}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Mentorship Topics */}
                        {alumnus.mentorship_topics && alumnus.mentorship_topics.length > 0 && (
                          <div className="flex gap-xs mt-sm" style={{ flexWrap: "wrap" }}>
                            {alumnus.mentorship_topics.slice(0, 3).map((t) => (
                              <Link
                                key={t}
                                href={`/alumni?open_to_mentor=true&topic=${encodeURIComponent(t)}`}
                                style={{
                                  padding: "0.15rem 0.5rem",
                                  borderRadius: "4px",
                                  background: "#020617",
                                  border: "1px solid #334155",
                                  color: "#cbd5e1",
                                  fontSize: "0.7rem",
                                }}
                              >
                                {t}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>

                      <div
                        className="mt-md pt-xs flex justify-between items-center text-xs"
                        style={{ borderTop: "1px solid #1e293b", color: "#94a3b8" }}
                      >
                        <span>{activeCity || "REVA Alumni"}</span>
                        <Link
                          href={`/alumni/${alumnus.id}`}
                          className="font-semibold text-sm"
                          style={{ color: "#fb923c" }}
                        >
                          View Profile →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination preserving all active filters */}
              {data.pages > 1 && (
                <div className="flex justify-center gap-sm mt-lg">
                  {page > 1 && (
                    <Link href={buildDirectoryUrl(sp, page - 1)} className="btn btn-outline">
                      Previous
                    </Link>
                  )}
                  <span className="btn btn-outline" style={{ pointerEvents: "none" }}>
                    Page {page} of {data.pages}
                  </span>
                  {page < data.pages && (
                    <Link href={buildDirectoryUrl(sp, page + 1)} className="btn btn-outline">
                      Next
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

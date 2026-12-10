import Link from "next/link";
import { getPlacementStats, PlacementStats } from "@/lib/api";

export const instant = false;

export default async function PlacementAnalyticsPage() {
  let stats: PlacementStats | null = null;
  let error: string | null = null;

  try {
    stats = await getPlacementStats();
  } catch (err: unknown) {
    error = err instanceof Error ? err.message : "Failed to load placement analytics.";
  }

  return (
    <div className="container py-lg">
      {/* Dark-mode minimal high-contrast header */}
      <div
        className="card mb-lg"
        style={{
          padding: "2.5rem",
          background: "#0f172a",
          color: "#f8fafc",
          border: "1px solid #334155",
        }}
      >
        <div className="flex justify-between items-center" style={{ flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <span
              style={{
                display: "inline-block",
                padding: "0.25rem 0.7rem",
                borderRadius: "4px",
                background: "#1e293b",
                border: "1px solid #475569",
                color: "#fb923c",
                fontSize: "0.75rem",
                fontWeight: 700,
              }}
            >
              PLACEMENT &amp; RECRUITER ANALYTICS
            </span>
            <h1 style={{ fontSize: "2.25rem", marginTop: "0.6rem", color: "#ffffff" }}>
              Cohort Placement Insights
            </h1>
            <p className="text-sm mt-xs" style={{ color: "#cbd5e1", maxWidth: "680px" }}>
              Aggregated placement rate, compensation benchmarks, program &amp; section comparisons, and top recruiting partners. Individual salaries remain private unless opted in by the alumnus.
            </p>
          </div>

          <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
            <Link href="/alumni" className="btn btn-accent">
              Explore Directory →
            </Link>
            <Link
              href="/referrals"
              className="btn btn-outline"
              style={{ background: "#020617", color: "#f8fafc", borderColor: "#334155" }}
            >
              Job Referrals
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="card text-center" style={{ color: "#dc2626" }}>
          {error}
        </div>
      )}

      {stats && (
        <>
          {/* KPI Cards */}
          <div
            className="grid gap-md mb-lg"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))" }}
          >
            <div
              className="card"
              style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #1e293b", padding: "1.5rem" }}
            >
              <div className="text-xs font-semibold" style={{ color: "#94a3b8" }}>TOTAL GRADUATES</div>
              <div style={{ fontSize: "2.2rem", fontWeight: 700, color: "#ffffff", marginTop: "0.35rem" }}>
                {stats.total_alumni}
              </div>
              <div className="text-xs mt-xs" style={{ color: "#60a5fa" }}>
                {stats.claimed_count} Claimed · {stats.mentors_count} Mentors
              </div>
            </div>

            <div
              className="card"
              style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #1e293b", padding: "1.5rem" }}
            >
              <div className="text-xs font-semibold" style={{ color: "#94a3b8" }}>PLACED ALUMNI</div>
              <div style={{ fontSize: "2.2rem", fontWeight: 700, color: "#fb923c", marginTop: "0.35rem" }}>
                {stats.total_placed}
              </div>
              <div className="text-xs mt-xs" style={{ color: "#cbd5e1" }}>
                {stats.placement_percentage}% Placement Rate
              </div>
            </div>

            <div
              className="card"
              style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #1e293b", padding: "1.5rem" }}
            >
              <div className="text-xs font-semibold" style={{ color: "#94a3b8" }}>AVERAGE PACKAGE</div>
              <div style={{ fontSize: "2.2rem", fontWeight: 700, color: "#ffffff", marginTop: "0.35rem" }}>
                {stats.average_lpa !== null ? `${stats.average_lpa} LPA` : "N/A"}
              </div>
              <div className="text-xs mt-xs" style={{ color: "#94a3b8" }}>
                Median: {stats.median_lpa !== null ? `${stats.median_lpa} LPA` : "N/A"}
              </div>
            </div>

            <div
              className="card"
              style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #1e293b", padding: "1.5rem" }}
            >
              <div className="text-xs font-semibold" style={{ color: "#94a3b8" }}>HIGHEST PACKAGE</div>
              <div style={{ fontSize: "2.2rem", fontWeight: 700, color: "#93c5fd", marginTop: "0.35rem" }}>
                {stats.highest_lpa !== null ? `${stats.highest_lpa} LPA` : "N/A"}
              </div>
              <div className="text-xs mt-xs" style={{ color: "#94a3b8" }}>
                Across verified offers
              </div>
            </div>
          </div>

          {/* Program & Section Breakdown */}
          <div className="grid grid-cols-2 gap-lg mb-lg">
            <div
              className="card"
              style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #1e293b", padding: "1.75rem" }}
            >
              <h2 className="mb-md" style={{ fontSize: "1.25rem", color: "#ffffff" }}>
                Program Breakdown
              </h2>
              {stats.by_program.length === 0 ? (
                <p className="text-sm" style={{ color: "#94a3b8" }}>No program data available yet.</p>
              ) : (
                <div className="flex flex-col gap-md">
                  {stats.by_program.map((prog) => (
                    <div key={prog.program} style={{ padding: "1rem", background: "#020617", borderRadius: "6px", border: "1px solid #1e293b" }}>
                      <div className="flex justify-between items-center mb-xs">
                        <Link
                          href={`/alumni?program=${encodeURIComponent(prog.program)}`}
                          style={{ fontWeight: 700, color: "#fb923c" }}
                        >
                          {prog.program}
                        </Link>
                        <span className="text-xs font-semibold" style={{ color: "#cbd5e1" }}>
                          {prog.placed} / {prog.total} placed ({prog.placement_percentage}%)
                        </span>
                      </div>
                      <div style={{ height: "8px", background: "#1e293b", borderRadius: "4px", overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${Math.min(100, prog.placement_percentage)}%`,
                            height: "100%",
                            background: "#ea580c",
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-xs mt-xs" style={{ color: "#94a3b8" }}>
                        <span>Avg: {prog.average_lpa !== null ? `${prog.average_lpa} LPA` : "N/A"}</span>
                        <span>Highest: {prog.highest_lpa !== null ? `${prog.highest_lpa} LPA` : "N/A"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              className="card"
              style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #1e293b", padding: "1.75rem" }}
            >
              <h2 className="mb-md" style={{ fontSize: "1.25rem", color: "#ffffff" }}>
                Section Breakdown
              </h2>
              {stats.by_section.length === 0 ? (
                <p className="text-sm" style={{ color: "#94a3b8" }}>No section breakdown available yet.</p>
              ) : (
                <div className="flex flex-col gap-md">
                  {stats.by_section.map((sec) => (
                    <div key={sec.section} style={{ padding: "1rem", background: "#020617", borderRadius: "6px", border: "1px solid #1e293b" }}>
                      <div className="flex justify-between items-center mb-xs">
                        <Link
                          href={`/alumni?section=${encodeURIComponent(sec.section)}`}
                          style={{ fontWeight: 700, color: "#93c5fd" }}
                        >
                          Section {sec.section}
                        </Link>
                        <span className="text-xs font-semibold" style={{ color: "#cbd5e1" }}>
                          {sec.placed} / {sec.total} placed ({sec.placement_percentage}%)
                        </span>
                      </div>
                      <div style={{ height: "8px", background: "#1e293b", borderRadius: "4px", overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${Math.min(100, sec.placement_percentage)}%`,
                            height: "100%",
                            background: "#3b82f6",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Top Hiring Companies */}
          <div
            className="card"
            style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #1e293b", padding: "1.75rem" }}
          >
            <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
              <div>
                <h2 style={{ fontSize: "1.3rem", color: "#ffffff", margin: 0 }}>
                  Top Recruiting Partners
                </h2>
                <p className="text-xs mt-xs" style={{ color: "#94a3b8" }}>
                  Click any company to inspect alumni placed there.
                </p>
              </div>
            </div>

            {stats.top_companies.length === 0 ? (
              <p className="text-sm" style={{ color: "#94a3b8" }}>
                Import placement data via Admin Panel to populate recruiting analytics.
              </p>
            ) : (
              <div
                className="grid gap-sm"
                style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}
              >
                {stats.top_companies.map((comp) => (
                  <Link
                    key={comp.company}
                    href={`/alumni?company=${encodeURIComponent(comp.company)}`}
                    style={{
                      display: "block",
                      padding: "1rem",
                      borderRadius: "6px",
                      background: "#020617",
                      border: "1px solid #334155",
                      color: "#f8fafc",
                    }}
                  >
                    <div className="flex justify-between items-center">
                      <span style={{ fontWeight: 700, color: "#fb923c" }}>{comp.company}</span>
                      <span
                        style={{
                          padding: "0.15rem 0.5rem",
                          borderRadius: "4px",
                          background: "#1e293b",
                          color: "#93c5fd",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                        }}
                      >
                        {comp.hires} {comp.hires === 1 ? "hire" : "hires"}
                      </span>
                    </div>
                    <div className="text-xs mt-xs" style={{ color: "#94a3b8" }}>
                      {comp.average_lpa !== null ? `Avg ${comp.average_lpa} LPA` : "Package private / undisclosed"}
                      {comp.highest_lpa !== null ? ` · Max ${comp.highest_lpa} LPA` : ""}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

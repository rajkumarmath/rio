"use client";

import { useState } from "react";
import Link from "next/link";
import type { ProgramPlacementStat } from "@/lib/api";

export default function AnalyticsBreakdown({
  programs,
}: {
  programs: ProgramPlacementStat[];
}) {
  const [expandedBranch, setExpandedBranch] = useState<string | null>(null);

  const toggleBranch = (progName: string) => {
    setExpandedBranch((prev) => (prev === progName ? null : progName));
  };

  if (programs.length === 0) {
    return (
      <p className="text-sm" style={{ color: "#64748b" }}>
        No program data available yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-md">
      {programs.map((prog) => {
        const isExpanded = expandedBranch === prog.program;
        const sections = prog.sections || [];
        const displayLabel = prog.program === "AI&DS" ? "AI&DS (AIDS)" : prog.program;

        return (
          <div
            key={prog.program}
            style={{
              padding: "1rem",
              background: "#f8f9fa",
              borderRadius: "6px",
              border: isExpanded ? "1px solid #e85d04" : "1px solid #e5e7eb",
              transition: "border-color 0.15s ease",
            }}
          >
            <button
              type="button"
              onClick={() => toggleBranch(prog.program)}
              aria-expanded={isExpanded}
              style={{
                width: "100%",
                background: "transparent",
                border: "none",
                padding: 0,
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <div className="flex justify-between items-center mb-xs" style={{ gap: "0.5rem" }}>
                <span style={{ fontWeight: 700, color: "#e85d04", fontSize: "1rem" }}>
                  {displayLabel} {isExpanded ? "▴" : "▾"}
                </span>
                <span className="text-xs font-semibold" style={{ color: "#334155" }}>
                  {prog.placed} / {prog.total} placed ({prog.placement_percentage}%)
                </span>
              </div>

              <div style={{ height: "8px", background: "#e5e7eb", borderRadius: "4px", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${Math.min(100, prog.placement_percentage)}%`,
                    height: "100%",
                    background: "#e85d04",
                  }}
                />
              </div>

              <div className="flex justify-between items-center text-xs mt-xs" style={{ color: "#64748b" }}>
                <span>
                  Avg: {prog.average_lpa !== null ? `${prog.average_lpa} LPA` : "N/A"} &bull; Highest:{" "}
                  {prog.highest_lpa !== null ? `${prog.highest_lpa} LPA` : "N/A"}
                </span>
                <span style={{ color: "#c2410c", fontWeight: 600 }}>
                  {isExpanded ? "Hide Sections A, B, C" : "View Sections A, B, C"}
                </span>
              </div>
            </button>

            {isExpanded && (
              <div
                className="mt-sm pt-sm"
                style={{ borderTop: "1px solid #e2e8f0", display: "grid", gap: "0.6rem" }}
              >
                <div className="flex justify-between items-center" style={{ flexWrap: "wrap", gap: "0.4rem" }}>
                  <span className="text-xs font-semibold" style={{ color: "#1e293b" }}>
                    {displayLabel} — Section Breakdown (A, B, C)
                  </span>
                  <Link
                    href={`/alumni?program=${encodeURIComponent(prog.program)}`}
                    className="text-xs font-semibold"
                    style={{ color: "#e85d04" }}
                  >
                    View All {displayLabel} &rarr;
                  </Link>
                </div>

                {sections.length === 0 ? (
                  <p className="text-xs" style={{ color: "#64748b" }}>
                    No section records found for {displayLabel}.
                  </p>
                ) : (
                  <div
                    className="grid gap-xs"
                    style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}
                  >
                    {sections.map((sec) => (
                      <Link
                        key={sec.section}
                        href={`/alumni?program=${encodeURIComponent(prog.program)}&section=${encodeURIComponent(sec.section)}`}
                        style={{
                          display: "block",
                          padding: "0.7rem 0.85rem",
                          background: "#ffffff",
                          borderRadius: "6px",
                          border: "1px solid #e5e7eb",
                          color: "#1e293b",
                        }}
                      >
                        <div className="flex justify-between items-center">
                          <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>
                            Section {sec.section}
                          </span>
                          <span className="text-xs font-semibold" style={{ color: "#e85d04" }}>
                            {sec.placement_percentage}%
                          </span>
                        </div>
                        <div className="text-xs mt-xs" style={{ color: "#475569" }}>
                          {sec.placed} / {sec.total} placed
                        </div>
                        <div className="text-xs" style={{ color: "#64748b" }}>
                          {sec.highest_lpa !== null ? `Max ${sec.highest_lpa} LPA` : "Offers private"}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

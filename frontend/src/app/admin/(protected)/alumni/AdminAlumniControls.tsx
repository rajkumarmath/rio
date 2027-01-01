"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { bulkDeleteAllAlumniAction } from "@/app/actions";

interface AdminAlumniControlsProps {
  initialSearch: string;
  initialProgram: string;
  initialSection: string;
  initialPlacement: string;
  initialClaimed: string;
  pageSize: number;
  totalCount: number;
}

export default function AdminAlumniControls({
  initialSearch,
  initialProgram,
  initialSection,
  initialPlacement,
  initialClaimed,
  pageSize,
  totalCount,
}: AdminAlumniControlsProps) {
  const router = useRouter();
  const [isNavigating, startTransition] = useTransition();
  const [search, setSearch] = useState(initialSearch);
  const [program, setProgram] = useState(initialProgram);
  const [section, setSection] = useState(initialSection);
  const [placementStatus, setPlacementStatus] = useState(initialPlacement);
  const [claimedStatus, setClaimedStatus] = useState(initialClaimed);

  const [modalOpen, setModalOpen] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [deletingAll, setDeletingAll] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);

  const firstRender = useRef(true);

  const navigateWithFilters = (overrides: {
    search?: string;
    program?: string;
    section?: string;
    placement_status?: string;
    claimed_status?: string;
  } = {}) => {
    const sp = new URLSearchParams();
    const s = overrides.search !== undefined ? overrides.search : search;
    const p = overrides.program !== undefined ? overrides.program : program;
    const sec = overrides.section !== undefined ? overrides.section : section;
    const ps = overrides.placement_status !== undefined ? overrides.placement_status : placementStatus;
    const cs = overrides.claimed_status !== undefined ? overrides.claimed_status : claimedStatus;

    if (s.trim()) sp.set("search", s.trim());
    if (p && p !== "all") sp.set("program", p);
    if (sec && sec !== "all") sp.set("section", sec);
    if (ps && ps !== "all") sp.set("placement_status", ps);
    if (cs && cs !== "all") sp.set("claimed_status", cs);
    sp.set("limit", String(pageSize));
    sp.set("page", "1");

    startTransition(() => {
      router.push(`/admin/alumni?${sp.toString()}`);
    });
  };

  // Debounced live search
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      navigateWithFilters({ search });
    }, 320);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handleBulkDelete = async () => {
    setDeletingAll(true);
    setBulkError(null);
    const res = await bulkDeleteAllAlumniAction(confirmPhrase);
    setDeletingAll(false);

    if (res.error) {
      setBulkError(res.error);
      return;
    }

    setModalOpen(false);
    setConfirmPhrase("");
    setBulkMessage(`Permanently erased ${res.deleted_count ?? 0} alumni records.`);
    router.push(`/admin/alumni?limit=${pageSize}`);
    router.refresh();
  };

  return (
    <div className="mb-md">
      {/* Header Row with Add Alumni + Compact Danger Button */}
      <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <span className="badge-reva-navy mb-xs">DATABASE WORKSPACE</span>
          <div className="flex items-center gap-sm" style={{ flexWrap: "wrap" }}>
            <h1 style={{ fontSize: "1.9rem", marginTop: "0.25rem" }}>Manage Alumni ({totalCount})</h1>
            {isNavigating && (
              <span
                style={{
                  padding: "0.2rem 0.65rem",
                  borderRadius: "4px",
                  background: "#fff7ed",
                  border: "1px solid #fed7aa",
                  color: "#c2410c",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                }}
              >
                Loading records...
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-sm" style={{ flexWrap: "wrap" }}>
          <Link href="/admin/import" className="btn btn-outline" style={{ fontSize: "0.84rem" }}>
            Import Workbook
          </Link>
          <Link href="/admin/alumni/new" className="btn btn-accent" style={{ fontSize: "0.84rem" }}>
            + Add Alumni
          </Link>
          <button
            type="button"
            onClick={() => {
              setBulkError(null);
              setConfirmPhrase("");
              setModalOpen(true);
            }}
            style={{
              padding: "0.45rem 0.85rem",
              borderRadius: "6px",
              background: "#fee2e2",
              border: "1px solid #fca5a5",
              color: "#991b1b",
              fontSize: "0.78rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Delete All Data
          </button>
        </div>
      </div>

      {bulkMessage && (
        <div
          className="mb-md text-sm"
          style={{
            padding: "0.75rem 1rem",
            borderRadius: "6px",
            background: "#fff7ed",
            border: "1px solid #fed7aa",
            color: "#c2410c",
            fontWeight: 600,
          }}
        >
          {bulkMessage}
        </div>
      )}

      {/* Search & Filter Action Bar */}
      <div
        className="card"
        style={{
          padding: "1rem 1.25rem",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
        }}
      >
        <div
          className="grid gap-sm admin-filter-grid"
          style={{ gridTemplateColumns: "2fr repeat(4, minmax(120px, 1fr))", alignItems: "end" }}
        >
          <div>
            <label className="text-xs font-semibold mb-xs block" style={{ color: "#475569" }}>
              Live Search (Name, SRN, Email, Company)
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="Type SRN, name, company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block" style={{ color: "#94a3b8" }}>
              Program
            </label>
            <select
              className="input-field"
              value={program}
              onChange={(e) => {
                setProgram(e.target.value);
                navigateWithFilters({ program: e.target.value });
              }}
            >
              <option value="all">All Programs</option>
              <option value="AIML">AIML</option>
              <option value="AI&DS">AI&amp;DS</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block" style={{ color: "#94a3b8" }}>
              Section
            </label>
            <select
              className="input-field"
              value={section}
              onChange={(e) => {
                setSection(e.target.value);
                navigateWithFilters({ section: e.target.value });
              }}
            >
              <option value="all">All Sections</option>
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block" style={{ color: "#94a3b8" }}>
              Placement
            </label>
            <select
              className="input-field"
              value={placementStatus}
              onChange={(e) => {
                setPlacementStatus(e.target.value);
                navigateWithFilters({ placement_status: e.target.value });
              }}
            >
              <option value="all">All</option>
              <option value="placed">Placed</option>
              <option value="unplaced">Unplaced</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block" style={{ color: "#94a3b8" }}>
              Claimed Status
            </label>
            <select
              className="input-field"
              value={claimedStatus}
              onChange={(e) => {
                setClaimedStatus(e.target.value);
                navigateWithFilters({ claimed_status: e.target.value });
              }}
            >
              <option value="all">All</option>
              <option value="claimed">Claimed</option>
              <option value="unclaimed">Unclaimed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Bulk Delete Confirmation Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-delete-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0, 0, 0, 0.78)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
        >
          <div
            className="card"
            style={{
              maxWidth: "480px",
              width: "100%",
              padding: "2rem",
              background: "#ffffff",
              border: "1px solid #fca5a5",
              borderTop: "4px solid #dc2626",
            }}
          >
            <span
              style={{
                display: "inline-block",
                padding: "0.2rem 0.6rem",
                borderRadius: "4px",
                background: "#fee2e2",
                color: "#991b1b",
                fontSize: "0.72rem",
                fontWeight: 700,
              }}
            >
              DANGER ZONE &bull; IRREVERSIBLE
            </span>
            <h2 id="bulk-delete-title" style={{ fontSize: "1.35rem", marginTop: "0.6rem", color: "#1e293b" }}>
              Erase All Alumni Records?
            </h2>
            <p className="text-sm mt-xs" style={{ color: "#475569", lineHeight: 1.55 }}>
              This will permanently delete every student/alumni profile, employment/education history, and referral post from the PostgreSQL database.
            </p>

            <div className="mt-md">
              <label className="text-xs font-semibold mb-xs block" style={{ color: "#991b1b" }}>
                Type <strong style={{ color: "#1e293b" }}>DELETE ALL ALUMNI</strong> to confirm:
              </label>
              <input
                type="text"
                className="input-field"
                placeholder="DELETE ALL ALUMNI"
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                style={{ borderColor: "#fca5a5" }}
              />
            </div>

            {bulkError && (
              <div className="text-xs mt-sm" style={{ color: "#dc2626", fontWeight: 600 }}>
                {bulkError}
              </div>
            )}

            <div className="flex justify-end gap-sm mt-lg">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="btn btn-outline"
                disabled={deletingAll}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkDelete}
                disabled={deletingAll || confirmPhrase.trim() !== "DELETE ALL ALUMNI"}
                style={{
                  padding: "0.6rem 1.25rem",
                  borderRadius: "6px",
                  border: "1px solid #dc2626",
                  background: confirmPhrase.trim() === "DELETE ALL ALUMNI" ? "#dc2626" : "#fecaca",
                  color: confirmPhrase.trim() === "DELETE ALL ALUMNI" ? "#ffffff" : "#991b1b",
                  fontWeight: 700,
                  cursor: confirmPhrase.trim() === "DELETE ALL ALUMNI" ? "pointer" : "not-allowed",
                }}
              >
                {deletingAll ? "Deleting..." : "Confirm Erase All"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 960px) {
          .admin-filter-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}

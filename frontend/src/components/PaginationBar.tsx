"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

interface PaginationBarProps {
  basePath: string;
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  pageSizeOptions: number[];
  pageSizeLabel?: string;
  queryParams?: Record<string, string | undefined>;
}

function buildHref(
  basePath: string,
  queryParams: Record<string, string | undefined>,
  page: number,
  limit: number
): string {
  const sp = new URLSearchParams();
  Object.entries(queryParams).forEach(([k, v]) => {
    if (k !== "page" && k !== "limit" && v !== undefined && v.trim() !== "") {
      sp.set(k, v);
    }
  });
  sp.set("page", String(page));
  sp.set("limit", String(limit));
  return `${basePath}?${sp.toString()}`;
}

function getPageTokens(currentPage: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const tokens: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    tokens.push("ellipsis");
  }
  for (let p = start; p <= end; p++) {
    tokens.push(p);
  }
  if (end < totalPages - 1) {
    tokens.push("ellipsis");
  }
  tokens.push(totalPages);
  return tokens;
}

export default function PaginationBar({
  basePath,
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  pageSizeOptions,
  pageSizeLabel = "Per page",
  queryParams = {},
}: PaginationBarProps) {
  const router = useRouter();

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, currentPage * pageSize);
  const tokens = getPageTokens(currentPage, Math.max(1, totalPages));

  const handleSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextLimit = parseInt(e.target.value, 10) || pageSizeOptions[0];
    router.push(buildHref(basePath, queryParams, 1, nextLimit));
  };

  return (
    <div
      className="card mt-lg flex justify-between items-center"
      style={{
        padding: "0.95rem 1.25rem",
        background: "#111827",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        flexWrap: "wrap",
        gap: "1rem",
      }}
    >
      {/* Count + Per Page Selector */}
      <div className="flex items-center gap-md" style={{ flexWrap: "wrap" }}>
        <span className="text-xs font-semibold" style={{ color: "#94a3b8" }}>
          Showing <strong style={{ color: "#f8fafc" }}>{startItem}–{endItem}</strong> of{" "}
          <strong style={{ color: "#f8fafc" }}>{totalItems}</strong> records
        </span>

        <label className="flex items-center gap-xs text-xs" style={{ color: "#94a3b8" }}>
          <span>{pageSizeLabel}:</span>
          <select
            value={pageSize}
            onChange={handleSizeChange}
            className="input-field"
            style={{
              width: "auto",
              padding: "0.35rem 0.65rem",
              fontSize: "0.8rem",
              background: "#090d16",
              color: "#f8fafc",
              borderColor: "rgba(255, 255, 255, 0.14)",
              cursor: "pointer",
            }}
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Page Controls */}
      {totalPages > 1 && (
        <div className="flex items-center gap-xs" style={{ flexWrap: "wrap" }}>
          {currentPage > 1 ? (
            <Link
              href={buildHref(basePath, queryParams, currentPage - 1, pageSize)}
              className="btn btn-outline"
              style={{ padding: "0.4rem 0.75rem", fontSize: "0.8rem" }}
            >
              ← Prev
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="btn btn-outline"
              style={{ padding: "0.4rem 0.75rem", fontSize: "0.8rem" }}
            >
              ← Prev
            </button>
          )}

          {tokens.map((tok, idx) =>
            tok === "ellipsis" ? (
              <span key={`el-${idx}`} style={{ padding: "0 0.35rem", color: "#64748b", fontSize: "0.85rem" }}>
                ...
              </span>
            ) : (
              <Link
                key={tok}
                href={buildHref(basePath, queryParams, tok, pageSize)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: "34px",
                  height: "34px",
                  padding: "0 0.55rem",
                  borderRadius: "6px",
                  fontSize: "0.82rem",
                  fontWeight: tok === currentPage ? 700 : 500,
                  background: tok === currentPage ? "linear-gradient(135deg, #ea580c, #f97316)" : "#090d16",
                  color: tok === currentPage ? "#ffffff" : "#cbd5e1",
                  border:
                    tok === currentPage
                      ? "1px solid rgba(249, 115, 22, 0.6)"
                      : "1px solid rgba(255, 255, 255, 0.1)",
                }}
              >
                {tok}
              </Link>
            )
          )}

          {currentPage < totalPages ? (
            <Link
              href={buildHref(basePath, queryParams, currentPage + 1, pageSize)}
              className="btn btn-outline"
              style={{ padding: "0.4rem 0.75rem", fontSize: "0.8rem" }}
            >
              Next →
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="btn btn-outline"
              style={{ padding: "0.4rem 0.75rem", fontSize: "0.8rem" }}
            >
              Next →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

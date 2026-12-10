"use client";

import { useState } from "react";
import { importPreviewAction, importExecuteAction } from "@/app/actions";
import { useRouter } from "next/navigation";

interface PreviewData {
  file_id: string;
  sheets_processed?: string[];
  headers: string[];
  suggested_mapping: Record<string, string | null>;
  total_rows: number;
  valid_rows: number;
  update_rows?: number;
  invalid_rows: number;
  duplicate_rows: number;
}

interface ImportResult {
  sheets_processed: string[];
  inserted_count: number;
  updated_count: number;
  skipped_rows_with_errors: Array<{
    sheet?: string;
    row?: number;
    srn?: string | null;
    email?: string | null;
    errors: string[];
  }>;
}

export default function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setPreviewData(null);
      setImportResult(null);
      setError(null);
    }
  };

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);

    const res = await importPreviewAction(formData);
    setLoading(false);

    if (res?.error) {
      setError(res.error);
    } else if (res?.data) {
      setPreviewData(res.data as PreviewData);
    }
  };

  const handleImport = async () => {
    if (!previewData?.file_id) return;

    setLoading(true);
    setError(null);

    const res = await importExecuteAction({
      file_id: previewData.file_id,
      mapping: previewData.suggested_mapping,
    });
    setLoading(false);

    if (res?.error) {
      setError(res.error);
    } else if (res?.data) {
      setImportResult(res.data as ImportResult);
      router.refresh();
    }
  };

  return (
    <div>
      {error && (
        <div
          style={{
            color: "#fca5a5",
            marginBottom: "1rem",
            padding: "0.75rem 1rem",
            backgroundColor: "#450a0a",
            border: "1px solid #dc2626",
            borderRadius: "6px",
          }}
        >
          {error}
        </div>
      )}

      {importResult && (
        <div
          style={{
            marginBottom: "1.25rem",
            padding: "1.25rem",
            backgroundColor: "#0f172a",
            color: "#f8fafc",
            border: "1px solid #334155",
            borderRadius: "8px",
          }}
        >
          <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "#fb923c", marginBottom: "0.5rem" }}>
            Import Completed Across {importResult.sheets_processed.length} Sheet(s)
          </div>
          <p className="text-sm" style={{ color: "#cbd5e1", marginBottom: "0.75rem" }}>
            Sheets: {importResult.sheets_processed.join(", ")}
          </p>
          <div className="grid grid-cols-3 gap-sm mb-md">
            <div style={{ padding: "0.75rem", background: "#1e293b", borderRadius: "6px" }}>
              <div className="text-xs" style={{ color: "#94a3b8" }}>Inserted New</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#f8fafc" }}>{importResult.inserted_count}</div>
            </div>
            <div style={{ padding: "0.75rem", background: "#1e293b", borderRadius: "6px" }}>
              <div className="text-xs" style={{ color: "#94a3b8" }}>Updated (SRN Upsert)</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#60a5fa" }}>{importResult.updated_count}</div>
            </div>
            <div style={{ padding: "0.75rem", background: "#1e293b", borderRadius: "6px" }}>
              <div className="text-xs" style={{ color: "#94a3b8" }}>Skipped / Errors</div>
              <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#f87171" }}>
                {importResult.skipped_rows_with_errors.length}
              </div>
            </div>
          </div>

          {importResult.skipped_rows_with_errors.length > 0 && (
            <div style={{ maxHeight: "180px", overflowY: "auto", background: "#020617", padding: "0.75rem", borderRadius: "6px", fontSize: "0.82rem", color: "#fca5a5" }}>
              {importResult.skipped_rows_with_errors.slice(0, 20).map((item, idx) => (
                <div key={idx}>
                  [{item.sheet || "Sheet"} Row {item.row}] {item.srn || item.email || ""}: {item.errors.join("; ")}
                </div>
              ))}
            </div>
          )}

          <div className="mt-md flex gap-sm">
            <button
              type="button"
              onClick={() => router.push("/admin/alumni")}
              className="btn btn-accent"
            >
              View Alumni Directory
            </button>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPreviewData(null);
                setImportResult(null);
              }}
              className="btn btn-outline"
            >
              Import Another File
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handlePreview} className="flex gap-md items-end mb-lg" style={{ flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: "240px" }}>
          <label className="font-semibold mb-xs" style={{ display: "block" }}>
            Select Multi-Sheet Workbook or CSV (.xlsx, .xls, .csv)
          </label>
          <input
            type="file"
            accept=".csv, .xlsx, .xls"
            onChange={handleFileChange}
            className="input-field"
            disabled={loading || !!importResult}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={!file || loading || !!importResult}>
          {loading ? "Parsing Workbook..." : "Preview Workbook"}
        </button>
      </form>

      {previewData && !importResult && (
        <div
          className="card"
          style={{
            backgroundColor: "#0f172a",
            color: "#f8fafc",
            border: "1px solid #334155",
          }}
        >
          <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
            <h3 style={{ color: "#ffffff", margin: 0 }}>Workbook Preview Summary</h3>
            {previewData.sheets_processed && previewData.sheets_processed.length > 0 && (
              <span className="text-xs" style={{ color: "#fb923c", fontWeight: 600 }}>
                Sheets Detected: {previewData.sheets_processed.join(", ")}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-md mb-md">
            <div style={{ padding: "0.75rem", background: "#1e293b", borderRadius: "6px" }}>
              <div className="text-xs" style={{ color: "#94a3b8" }}>Total Rows</div>
              <div className="font-semibold" style={{ fontSize: "1.3rem", color: "#f8fafc" }}>
                {previewData.total_rows}
              </div>
            </div>
            <div style={{ padding: "0.75rem", background: "#1e293b", borderRadius: "6px" }}>
              <div className="text-xs" style={{ color: "#94a3b8" }}>New Inserts / Updates</div>
              <div className="font-semibold" style={{ fontSize: "1.3rem", color: "#60a5fa" }}>
                {previewData.valid_rows} new / {previewData.update_rows || 0} upsert
              </div>
            </div>
            <div style={{ padding: "0.75rem", background: "#1e293b", borderRadius: "6px" }}>
              <div className="text-xs" style={{ color: "#94a3b8" }}>Invalid / Duplicates</div>
              <div className="font-semibold" style={{ fontSize: "1.3rem", color: "#f87171" }}>
                {previewData.invalid_rows} invalid / {previewData.duplicate_rows} dup
              </div>
            </div>
          </div>

          <div className="flex gap-sm">
            <button onClick={handleImport} className="btn btn-accent" disabled={loading}>
              {loading ? "Importing..." : "Confirm & Run Smart Upsert"}
            </button>
            <button onClick={() => setPreviewData(null)} className="btn btn-outline" disabled={loading}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

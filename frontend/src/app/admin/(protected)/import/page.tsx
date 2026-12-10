import ImportForm from "./ImportForm";

export default function AdminImportPage() {
  return (
    <div>
      <div className="flex justify-between items-center mb-md" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
        <h1>Import Alumni Data</h1>
        <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
          <a
            href="/alumni_import_template.xlsx"
            download="alumni_import_template.xlsx"
            className="btn btn-accent flex items-center gap-xs"
            title="Download blank Excel spreadsheet formatted with required headers"
          >
            Download Excel Template (.xlsx)
          </a>
          <a
            href="/alumni_import_template.csv"
            download="alumni_import_template.csv"
            className="btn btn-outline flex items-center gap-xs"
            title="Download CSV template"
          >
            Download CSV (.csv)
          </a>
        </div>
      </div>

      <div className="card mb-lg" style={{ background: "#ffffff" }}>
        <h2 className="mb-sm" style={{ fontSize: "1.15rem", color: "#1e293b" }}>
          Multi-Sheet Workbook Support &amp; Supported Columns
        </h2>
        <p className="text-secondary text-sm mb-md">
          Upload REVA Alumni Cell multi-sheet `.xlsx` workbooks (e.g. `AIML` &amp; `AI&amp;DS` tabs) or `.csv` files. Dynamic header detection skips university title banners and performs Smart SRN Upserts without overwriting claimed profiles.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "0.65rem", fontSize: "0.86rem" }}>
          {[
            { label: "SRN", hint: "e.g. R22EA001 (Primary ID)" },
            { label: "Name", hint: "Full student/alumni name" },
            { label: "Section & Program", hint: "e.g. A / B / C, AIML, AI&DS" },
            { label: "REVA Mail Id / Email-id", hint: "Normalized to reva_email" },
            { label: "Personal Email-id", hint: "Normalized to personal_email" },
            { label: "Date of Birth [dd/mm/yyyy]", hint: "String or native Excel date" },
            { label: "Contact No", hint: "Cleaned phone string" },
            { label: "Placement Details & Package", hint: "Company + nullable LPA" },
            { label: "Permanent Address", hint: "Extracts city heuristically" },
          ].map((col) => (
            <div
              key={col.label}
              style={{
                padding: "0.6rem 0.8rem",
                borderRadius: "6px",
                background: "#f8f9fa",
                border: "1px solid #e5e7eb",
              }}
            >
              <strong style={{ color: "#c2410c" }}>{col.label}</strong>
              <div className="text-secondary text-xs mt-xs">{col.hint}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ background: "#ffffff" }}>
        <ImportForm />
      </div>
    </div>
  );
}

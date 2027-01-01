export default function AdminAlumniLoading() {
  const placeholderRows = Array.from({ length: 8 });

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <div className="flex justify-between items-center" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <div style={{ width: "130px", height: "20px", background: "#e2e8f0", borderRadius: "4px" }} />
          <div style={{ width: "260px", height: "32px", background: "#e2e8f0", borderRadius: "6px", marginTop: "8px" }} />
        </div>
        <div className="flex items-center gap-xs">
          <div className="loading-spinner" aria-label="Loading alumni records" />
          <span className="text-sm font-semibold" style={{ color: "#c2410c" }}>
            Loading alumni records...
          </span>
        </div>
      </div>

      <div className="card" style={{ padding: "1rem", background: "#ffffff", border: "1px solid #e5e7eb" }}>
        <div style={{ height: "42px", background: "#f1f5f9", borderRadius: "6px" }} />
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden", background: "#ffffff" }}>
        <div style={{ padding: "0.85rem 1rem", background: "#f8f9fa", borderBottom: "1px solid #e5e7eb" }}>
          <div style={{ width: "60%", height: "16px", background: "#e2e8f0", borderRadius: "4px" }} />
        </div>
        {placeholderRows.map((_, idx) => (
          <div
            key={idx}
            style={{
              display: "grid",
              gridTemplateColumns: "110px 1.2fr 1fr 1fr 100px 1.2fr 110px",
              gap: "0.75rem",
              padding: "0.9rem 1rem",
              borderBottom: "1px solid #f1f5f9",
              alignItems: "center",
            }}
          >
            <div style={{ height: "18px", background: "#f1f5f9", borderRadius: "4px" }} />
            <div style={{ height: "18px", background: "#f1f5f9", borderRadius: "4px" }} />
            <div style={{ height: "16px", background: "#f1f5f9", borderRadius: "4px" }} />
            <div style={{ height: "18px", background: "#fff7ed", borderRadius: "4px" }} />
            <div style={{ height: "18px", background: "#f1f5f9", borderRadius: "4px" }} />
            <div style={{ height: "16px", background: "#f1f5f9", borderRadius: "4px" }} />
            <div style={{ height: "24px", background: "#f1f5f9", borderRadius: "4px" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

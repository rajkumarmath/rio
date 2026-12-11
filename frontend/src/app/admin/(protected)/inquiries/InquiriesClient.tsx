"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HelpdeskInquiry } from "@/lib/adminApi";
import { updateHelpdeskInquiryAction, deleteHelpdeskInquiryAction } from "@/app/actions";

export default function InquiriesClient({
  initialItems,
  initialOpenCount,
}: {
  initialItems: HelpdeskInquiry[];
  initialOpenCount: number;
}) {
  const router = useRouter();
  const [items, setItems] = useState<HelpdeskInquiry[]>(initialItems);
  const [openCount, setOpenCount] = useState<number>(initialOpenCount);
  const [filterStatus, setFilterStatus] = useState<"all" | "open" | "resolved">("all");
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const row of initialItems) {
      map[row.id] = row.admin_notes || "";
    }
    return map;
  });
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visibleItems = items.filter((item) => {
    if (filterStatus === "all") return true;
    return item.status === filterStatus;
  });

  const handleStatusToggle = async (item: HelpdeskInquiry) => {
    const nextStatus = item.status === "open" ? "resolved" : "open";
    setBusyId(item.id);
    setFeedback(null);
    setErrorMsg(null);

    const res = await updateHelpdeskInquiryAction(item.id, {
      status: nextStatus,
      admin_notes: notesDraft[item.id] ?? item.admin_notes ?? null,
    });
    setBusyId(null);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    const updated = res.data as HelpdeskInquiry;
    setItems((prev) => prev.map((r) => (r.id === item.id ? updated : r)));
    setOpenCount((prev) => (nextStatus === "resolved" ? Math.max(0, prev - 1) : prev + 1));
    setFeedback(`Ticket #INQ-${item.id} marked as ${nextStatus}.`);
    router.refresh();
  };

  const handleSaveNotes = async (item: HelpdeskInquiry) => {
    setBusyId(item.id);
    setFeedback(null);
    setErrorMsg(null);

    const res = await updateHelpdeskInquiryAction(item.id, {
      admin_notes: (notesDraft[item.id] ?? "").trim() || null,
    });
    setBusyId(null);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    const updated = res.data as HelpdeskInquiry;
    setItems((prev) => prev.map((r) => (r.id === item.id ? updated : r)));
    setFeedback(`Admin notes saved for ticket #INQ-${item.id}.`);
  };

  const handleDelete = async (item: HelpdeskInquiry) => {
    setBusyId(item.id);
    setFeedback(null);
    setErrorMsg(null);

    const res = await deleteHelpdeskInquiryAction(item.id);
    setBusyId(null);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    setItems((prev) => prev.filter((r) => r.id !== item.id));
    if (item.status === "open") {
      setOpenCount((prev) => Math.max(0, prev - 1));
    }
    setFeedback(`Deleted inquiry #INQ-${item.id}.`);
    router.refresh();
  };

  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <div className="card" style={{ padding: "1.5rem", background: "#ffffff", borderTop: "4px solid #e85d04" }}>
        <div className="flex justify-between items-center" style={{ flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <span className="badge-reva-navy">ALUMNI HELPDESK INBOX</span>
            <h1 style={{ fontSize: "1.75rem", color: "#1e293b", marginTop: "0.35rem" }}>
              Helpdesk &amp; Correction Requests
            </h1>
            <p className="text-sm mt-xs" style={{ color: "#64748b" }}>
              Review SRN/DOB correction requests, transcript queries, and resolve or remove spam inquiries.
            </p>
          </div>

          <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
            {(["all", "open", "resolved"] as const).map((tab) => {
              const active = filterStatus === tab;
              const label =
                tab === "all"
                  ? `All (${items.length})`
                  : tab === "open"
                    ? `Open (${openCount})`
                    : `Resolved (${Math.max(0, items.length - openCount)})`;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterStatus(tab)}
                  style={{
                    padding: "0.45rem 0.9rem",
                    borderRadius: "6px",
                    border: active ? "1px solid #e85d04" : "1px solid #cbd5e1",
                    background: active ? "#e85d04" : "#ffffff",
                    color: active ? "#ffffff" : "#1e293b",
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            padding: "0.8rem 1rem",
            borderRadius: "6px",
            background: "#fff7ed",
            border: "1px solid #fed7aa",
            color: "#c2410c",
            fontSize: "0.88rem",
            fontWeight: 600,
          }}
        >
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: "0.8rem 1rem",
            borderRadius: "6px",
            background: "#fee2e2",
            border: "1px solid #dc2626",
            color: "#991b1b",
            fontSize: "0.88rem",
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className="card text-center" style={{ padding: "2.5rem", background: "#ffffff", color: "#64748b" }}>
          No inquiries in this view.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "1rem" }}>
          {visibleItems.map((item) => {
            const isOpen = item.status === "open";
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="card"
                style={{
                  padding: "1.4rem",
                  background: "#ffffff",
                  border: "1px solid #e5e7eb",
                  borderLeft: isOpen ? "4px solid #e85d04" : "4px solid #475569",
                  display: "grid",
                  gap: "0.9rem",
                }}
              >
                <div className="flex justify-between items-start" style={{ flexWrap: "wrap", gap: "0.75rem" }}>
                  <div>
                    <div className="flex items-center gap-xs" style={{ flexWrap: "wrap" }}>
                      <span
                        style={{
                          padding: "0.18rem 0.55rem",
                          borderRadius: "4px",
                          background: "#1e293b",
                          color: "#ffffff",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                        }}
                      >
                        #INQ-{item.id}
                      </span>
                      <span
                        style={{
                          padding: "0.18rem 0.55rem",
                          borderRadius: "4px",
                          background: isOpen ? "#fff7ed" : "#f1f5f9",
                          border: isOpen ? "1px solid #fed7aa" : "1px solid #cbd5e1",
                          color: isOpen ? "#c2410c" : "#334155",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          textTransform: "uppercase",
                        }}
                      >
                        {item.status}
                      </span>
                      {item.srn && (
                        <span className="badge-reva-navy" style={{ fontSize: "0.72rem" }}>
                          SRN: {item.srn}
                        </span>
                      )}
                      <span className="text-xs font-semibold" style={{ color: "#e85d04" }}>
                        {item.topic}
                      </span>
                    </div>

                    <div className="mt-xs" style={{ fontWeight: 700, fontSize: "1.05rem", color: "#1e293b" }}>
                      {item.full_name}{" "}
                      <a href={`mailto:${item.email}`} className="text-sm font-medium" style={{ color: "#475569" }}>
                        ({item.email})
                      </a>
                    </div>
                  </div>

                  {item.created_at && (
                    <span className="text-xs" style={{ color: "#64748b" }}>
                      {new Date(item.created_at).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  )}
                </div>

                <div
                  style={{
                    padding: "0.85rem 1rem",
                    background: "#f8f9fa",
                    borderRadius: "6px",
                    border: "1px solid #e5e7eb",
                    color: "#1e293b",
                    fontSize: "0.92rem",
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.55,
                  }}
                >
                  {item.message}
                </div>

                <div>
                  <label className="text-xs font-semibold block mb-xs" style={{ color: "#475569" }}>
                    Admin Resolution Notes
                  </label>
                  <textarea
                    rows={2}
                    className="input-field"
                    placeholder="Optional internal note or resolution details..."
                    value={notesDraft[item.id] ?? ""}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({
                        ...prev,
                        [item.id]: e.target.value,
                      }))
                    }
                    style={{ fontSize: "0.86rem" }}
                  />
                </div>

                <div className="flex justify-between items-center" style={{ flexWrap: "wrap", gap: "0.65rem" }}>
                  <div className="flex gap-xs" style={{ flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleStatusToggle(item)}
                      className={isOpen ? "btn btn-accent" : "btn btn-outline"}
                      style={{ padding: "0.45rem 0.95rem", fontSize: "0.83rem" }}
                    >
                      {isBusy ? "Updating..." : isOpen ? "Mark Resolved" : "Reopen Ticket"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleSaveNotes(item)}
                      className="btn btn-outline"
                      style={{ padding: "0.45rem 0.95rem", fontSize: "0.83rem" }}
                    >
                      Save Notes
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDelete(item)}
                    className="btn btn-outline"
                    style={{
                      padding: "0.45rem 0.9rem",
                      fontSize: "0.82rem",
                      background: "#fee2e2",
                      borderColor: "#fca5a5",
                      color: "#991b1b",
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

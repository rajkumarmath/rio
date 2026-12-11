"use client";

import { useState, FormEvent } from "react";
import { API_BASE_URL } from "@/lib/api";

interface SubmittedTicket {
  id: number;
  full_name: string;
  email: string;
  srn?: string | null;
  topic: string;
  status: string;
}

export default function ContactFormClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [srn, setSrn] = useState("");
  const [category, setCategory] = useState("Alumni Assist & Transcripts");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ticket, setTicket] = useState<SubmittedTicket | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`${API_BASE_URL}/api/cms/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: name.trim(),
          email: email.trim(),
          srn: srn.trim() || null,
          topic: category,
          message: message.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail =
          typeof data.detail === "string"
            ? data.detail
            : Array.isArray(data.detail) && data.detail[0]?.msg
              ? String(data.detail[0].msg)
              : res.status === 429
                ? "Too many inquiries submitted recently. Please wait a few minutes before sending another."
                : "Could not submit your inquiry. Please check your entries and try again.";
        setErrorMsg(detail);
        return;
      }
      setTicket(data as SubmittedTicket);
    } catch {
      setErrorMsg("Network error submitting inquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (ticket) {
    return (
      <div
        className="card"
        style={{
          padding: "28px",
          background: "#fff7ed",
          border: "1px solid #fed7aa",
          borderTop: "4px solid #e85d04",
        }}
      >
        <div
          style={{
            display: "inline-block",
            padding: "0.25rem 0.65rem",
            borderRadius: "4px",
            background: "#1e293b",
            color: "#ffffff",
            fontSize: "0.75rem",
            fontWeight: 700,
            letterSpacing: "0.04em",
            marginBottom: "10px",
          }}
        >
          TICKET REFERENCE: #INQ-{ticket.id}
        </div>
        <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.3rem", fontWeight: 700, color: "#1e293b", marginBottom: "8px" }}>
          Inquiry Submitted Successfully
        </h3>
        <p style={{ color: "#475569", fontSize: "0.94rem", lineHeight: 1.6, marginBottom: "16px" }}>
          Thank you, <strong>{ticket.full_name}</strong>. Your <strong>{ticket.topic}</strong> request has been logged under reference{" "}
          <strong>#INQ-{ticket.id}</strong>. The REVA University Alumni Office will review and respond to{" "}
          <strong>{ticket.email}</strong>.
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setTicket(null);
            setMessage("");
            setErrorMsg(null);
          }}
        >
          Submit Another Inquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card" style={{ padding: "28px", display: "grid", gap: "16px" }}>
      <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.45rem", fontWeight: 700, color: "#1e293b" }}>
        Alumni Helpdesk &amp; Query Form
      </h2>
      <p style={{ fontSize: "0.88rem", color: "#64748b", marginTop: "-8px" }}>
        Reach the REVA University Alumni Office for transcripts, profile/SRN/DOB corrections, or event participation.
      </p>

      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: "0.75rem 0.95rem",
            borderRadius: "6px",
            background: "#fee2e2",
            border: "1px solid #dc2626",
            color: "#991b1b",
            fontSize: "0.86rem",
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px" }}>
        <div>
          <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 600, color: "#1e293b", marginBottom: "6px" }}>
            Full Name *
          </label>
          <input
            type="text"
            required
            className="input-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
          />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 600, color: "#1e293b", marginBottom: "6px" }}>
            Email Address *
          </label>
          <input
            type="email"
            required
            className="input-field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px" }}>
        <div>
          <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 600, color: "#1e293b", marginBottom: "6px" }}>
            SRN (Optional)
          </label>
          <input
            type="text"
            className="input-field"
            value={srn}
            onChange={(e) => setSrn(e.target.value)}
            placeholder="e.g. R22EA001"
          />
        </div>
        <div>
          <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 600, color: "#1e293b", marginBottom: "6px" }}>
            Topic
          </label>
          <select className="input-field" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option>Alumni Assist &amp; Transcripts</option>
            <option>Profile Claim &amp; OTP Support</option>
            <option>Campus Visit &amp; Guest House</option>
            <option>Mentorship &amp; Placement Collaboration</option>
            <option>General Inquiry</option>
          </select>
        </div>
      </div>

      <div>
        <label style={{ display: "block", fontSize: "0.84rem", fontWeight: 600, color: "#1e293b", marginBottom: "6px" }}>
          Message *
        </label>
        <textarea
          required
          rows={4}
          className="input-field"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your request or query..."
        />
      </div>

      <div>
        <button type="submit" disabled={submitting} className="btn btn-accent">
          {submitting ? "Submitting..." : "Submit Inquiry"}
        </button>
      </div>
    </form>
  );
}

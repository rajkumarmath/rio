"use client";

import { useState, FormEvent } from "react";

export default function ContactFormClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [srn, setSrn] = useState("");
  const [category, setCategory] = useState("Alumni Assist & Transcripts");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div
        className="card"
        style={{
          padding: "28px",
          background: "#fff7ed",
          border: "1px solid #fed7aa",
        }}
      >
        <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.3rem", fontWeight: 700, color: "#1e293b", marginBottom: "8px" }}>
          Inquiry Prepared for RUAA Secretariat
        </h3>
        <p style={{ color: "#475569", fontSize: "0.94rem", lineHeight: 1.6, marginBottom: "16px" }}>
          Thank you, <strong>{name}</strong>. For immediate processing of <strong>{category}</strong> requests, please write to{" "}
          <a href={`mailto:alumni@reva.edu.in?subject=${encodeURIComponent(`[${category}] ${name} (${srn || "Alumni"})`)}&body=${encodeURIComponent(message)}`} style={{ color: "#e85d04", fontWeight: 700 }}>
            alumni@reva.edu.in
          </a>{" "}
          or call <strong>+91-90211 90211</strong>.
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setSubmitted(false);
            setMessage("");
          }}
        >
          Send Another Inquiry
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card" style={{ padding: "28px", display: "grid", gap: "16px" }}>
      <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.45rem", fontWeight: 700, color: "#1e293b" }}>
        Alumni Helpdesk & Query Form
      </h2>
      <p style={{ fontSize: "0.88rem", color: "#64748b", marginTop: "-8px" }}>
        Reach the REVA University Alumni Office for transcripts, profile corrections, or event participation.
      </p>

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
        <button type="submit" className="btn btn-accent">
          Prepare Inquiry
        </button>
      </div>
    </form>
  );
}

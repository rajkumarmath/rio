"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReferralPost } from "@/lib/api";
import { createReferralAction, toggleReferralAction } from "@/app/actions";

export default function ReferralsClient({
  initialReferrals,
  isAlumniSignedIn,
  signedInAlumniId,
}: {
  initialReferrals: ReferralPost[];
  isAlumniSignedIn: boolean;
  signedInAlumniId: number | null;
}) {
  const router = useRouter();
  const [referrals, setReferrals] = useState<ReferralPost[]>(initialReferrals);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showPostForm, setShowPostForm] = useState(false);

  // Create form state
  const [company, setCompany] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [jobType, setJobType] = useState("Full-Time");
  const [applyTarget, setApplyTarget] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const filtered = referrals.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.company.toLowerCase().includes(q) ||
      r.role_title.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q);
    const matchesType = !typeFilter || r.job_type.toLowerCase() === typeFilter.toLowerCase();
    return matchesSearch && matchesType;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFormSuccess(null);

    const res = await createReferralAction({
      company,
      role_title: roleTitle,
      job_type: jobType,
      apply_link_or_email: applyTarget,
      description,
    });
    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    if (res.data) {
      setReferrals((prev) => [res.data as ReferralPost, ...prev]);
      setCompany("");
      setRoleTitle("");
      setApplyTarget("");
      setDescription("");
      setShowPostForm(false);
      setFormSuccess("Referral posted to the REVA Alumni Board.");
      router.refresh();
    }
  };

  const handleArchive = async (id: number) => {
    const res = await toggleReferralAction(id, false);
    if (!res.error) {
      setReferrals((prev) => prev.filter((item) => item.id !== id));
      router.refresh();
    }
  };

  return (
    <div className="container py-lg">
      {/* Dark Header */}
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
              ALUMNI REFERRAL &amp; HIRING BOARD
            </span>
            <h1 style={{ fontSize: "2.2rem", marginTop: "0.6rem", color: "#ffffff" }}>
              Jobs, Internships &amp; Alumni Referrals
            </h1>
            <p className="text-sm mt-xs" style={{ color: "#cbd5e1", maxWidth: "660px" }}>
              Verified openings shared by REVA alumni across top recruiters. Signed-in alumni can post active referrals directly.
            </p>
          </div>

          <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
            {isAlumniSignedIn ? (
              <button
                type="button"
                onClick={() => setShowPostForm(!showPostForm)}
                className="btn btn-accent"
              >
                {showPostForm ? "Close Form" : "+ Post a Referral"}
              </button>
            ) : (
              <Link href="/signin" className="btn btn-accent">
                Alumni Sign In to Post
              </Link>
            )}
            <Link
              href="/alumni"
              className="btn btn-outline"
              style={{ background: "#020617", color: "#f8fafc", borderColor: "#334155" }}
            >
              Browse Alumni Directory
            </Link>
          </div>
        </div>
      </div>

      {formSuccess && (
        <div
          className="mb-md"
          style={{
            padding: "0.85rem 1rem",
            borderRadius: "6px",
            background: "#0f172a",
            border: "1px solid #3b82f6",
            color: "#93c5fd",
            fontWeight: 600,
          }}
        >
          {formSuccess}
        </div>
      )}

      {/* Post Referral Form (Only shown to authenticated alumni) */}
      {showPostForm && isAlumniSignedIn && (
        <div
          className="card mb-lg"
          style={{
            padding: "2rem",
            background: "#0f172a",
            color: "#f8fafc",
            border: "1px solid #ea580c",
          }}
        >
          <h2 className="mb-md" style={{ color: "#ffffff", fontSize: "1.3rem" }}>
            Post a Job or Internship Referral
          </h2>

          {formError && (
            <div
              className="mb-md text-sm"
              style={{
                padding: "0.75rem",
                borderRadius: "6px",
                background: "#450a0a",
                border: "1px solid #dc2626",
                color: "#fca5a5",
              }}
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleCreate} className="flex flex-col gap-md">
            <div className="grid grid-cols-2 gap-md">
              <div>
                <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
                  Company *
                </label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder="e.g. Walmart Global Tech"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>

              <div>
                <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
                  Role Title *
                </label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder="e.g. SDE I / ML Intern"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>

              <div>
                <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
                  Job Type *
                </label>
                <select
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value)}
                  className="input-field"
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                >
                  <option value="Full-Time">Full-Time</option>
                  <option value="Internship">Internship</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
                  Application Link or Referrer Email *
                </label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder="https://careers... or name@company.com"
                  value={applyTarget}
                  onChange={(e) => setApplyTarget(e.target.value)}
                  style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold mb-xs block" style={{ color: "#cbd5e1" }}>
                Eligibility, Skills &amp; Referral Instructions *
              </label>
              <textarea
                required
                rows={4}
                className="input-field"
                placeholder="Mention eligible batches, required skills, and what candidates should send..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{ background: "#020617", color: "#ffffff", borderColor: "#334155" }}
              />
            </div>

            <div className="flex justify-end gap-sm">
              <button type="submit" disabled={submitting} className="btn btn-accent">
                {submitting ? "Publishing..." : "Publish Referral"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filters */}
      <div
        className="card mb-md flex gap-md items-center"
        style={{
          padding: "1rem 1.25rem",
          background: "#0f172a",
          border: "1px solid #1e293b",
          flexWrap: "wrap",
        }}
      >
        <input
          type="text"
          className="input-field"
          placeholder="Filter by company, role, or skills..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ flex: 1, minWidth: "220px", background: "#020617", color: "#ffffff", borderColor: "#334155" }}
        />

        <select
          className="input-field"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          style={{ width: "200px", background: "#020617", color: "#ffffff", borderColor: "#334155" }}
        >
          <option value="">All Job Types</option>
          <option value="Full-Time">Full-Time</option>
          <option value="Internship">Internship</option>
        </select>
      </div>

      {/* Referral Cards */}
      {filtered.length === 0 ? (
        <div
          className="card text-center py-lg"
          style={{ background: "#0f172a", color: "#94a3b8", border: "1px solid #1e293b" }}
        >
          No active referrals match your filter yet. Signed-in alumni can post openings above.
        </div>
      ) : (
        <div className="flex flex-col gap-md">
          {filtered.map((post) => {
            const isEmail = post.apply_link_or_email.includes("@") && !post.apply_link_or_email.startsWith("http");
            const applyHref = isEmail
              ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(post.apply_link_or_email)}&su=${encodeURIComponent(`REVA Referral: ${post.role_title} at ${post.company}`)}`
              : post.apply_link_or_email;
            const isOwner = signedInAlumniId !== null && Number(signedInAlumniId) === Number(post.alumni_id);

            return (
              <div
                key={post.id}
                className="card flex justify-between items-start"
                style={{
                  padding: "1.5rem",
                  background: "#0f172a",
                  color: "#f8fafc",
                  border: "1px solid #1e293b",
                  flexWrap: "wrap",
                  gap: "1rem",
                }}
              >
                <div style={{ flex: 1, minWidth: "260px" }}>
                  <div className="flex items-center gap-xs mb-xs" style={{ flexWrap: "wrap" }}>
                    <span
                      style={{
                        padding: "0.2rem 0.6rem",
                        borderRadius: "4px",
                        background: post.job_type === "Internship" ? "#1e3a8a" : "#ea580c",
                        color: "#ffffff",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                      }}
                    >
                      {post.job_type}
                    </span>
                    <Link
                      href={`/alumni?company=${encodeURIComponent(post.company)}`}
                      style={{ color: "#fb923c", fontWeight: 700, fontSize: "0.9rem" }}
                    >
                      {post.company}
                    </Link>
                  </div>

                  <h3 style={{ color: "#ffffff", fontSize: "1.2rem", margin: "0.2rem 0" }}>
                    {post.role_title}
                  </h3>

                  <p className="text-sm mt-xs" style={{ color: "#cbd5e1", lineHeight: 1.55 }}>
                    {post.description}
                  </p>

                  <div className="text-xs mt-sm" style={{ color: "#94a3b8" }}>
                    Posted by{" "}
                    <Link href={`/alumni/${post.alumni_id}`} style={{ color: "#93c5fd", fontWeight: 600 }}>
                      {post.alumni_name || "REVA Alumnus"}
                    </Link>
                    {post.alumni_program ? ` (${post.alumni_program})` : ""}
                    {post.alumni_batch_year ? ` · Batch ${post.alumni_batch_year}` : ""}
                  </div>
                </div>

                <div className="flex flex-col gap-xs items-end">
                  <a
                    href={applyHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-accent"
                    style={{ fontSize: "0.88rem" }}
                  >
                    {isEmail ? "Request Referral →" : "Apply Externally →"}
                  </a>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleArchive(post.id)}
                      className="btn btn-outline"
                      style={{
                        fontSize: "0.75rem",
                        padding: "0.35rem 0.75rem",
                        background: "#020617",
                        color: "#fca5a5",
                        borderColor: "#7f1d1d",
                      }}
                    >
                      Close Listing
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

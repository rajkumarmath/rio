"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAlumni, ActionState } from "@/app/actions";
import PasswordInput from "@/components/PasswordInput";

export default function AlumniAuthGate({
  id,
  srn,
  name,
}: {
  id: string;
  srn?: string | null;
  name: string;
}) {
  const [state, formAction, isPending] = useActionState<ActionState | null, FormData>(loginAlumni, null);

  return (
    <div className="container py-lg" style={{ maxWidth: "620px", margin: "0 auto" }}>
      <div
        className="card"
        style={{
          padding: "2.5rem",
          background: "#0f172a",
          color: "#f8fafc",
          border: "1px solid #334155",
        }}
      >
        <div className="text-center mb-lg">
          <span
            style={{
              display: "inline-block",
              padding: "0.25rem 0.75rem",
              borderRadius: "4px",
              background: "#1e293b",
              border: "1px solid #475569",
              color: "#fb923c",
              fontSize: "0.75rem",
              fontWeight: 700,
            }}
          >
            OWNER AUTHENTICATION REQUIRED
          </span>
          <h1 style={{ fontSize: "1.8rem", marginTop: "0.65rem", color: "#ffffff" }}>
            Verify Profile Ownership
          </h1>
          <p className="text-sm mt-xs" style={{ color: "#cbd5e1" }}>
            This profile belongs to <strong>{name}</strong>. Sign in with your verified SRN/email and password, or claim this profile via Date of Birth + Email OTP.
          </p>
        </div>

        {state?.error && (
          <div
            className="mb-md text-sm text-center"
            style={{
              padding: "0.85rem",
              borderRadius: "6px",
              background: "#450a0a",
              border: "1px solid #dc2626",
              color: "#fca5a5",
              fontWeight: 500,
            }}
          >
            {state.error}
          </div>
        )}

        <form action={formAction} className="flex flex-col gap-md">
          <input type="hidden" name="redirect" value={`/alumni/${id}/edit`} />
          <input type="text" name="_hp_security_check" style={{ display: "none" }} tabIndex={-1} autoComplete="off" />

          <div>
            <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
              SRN or Registered Email
            </label>
            <input
              type="text"
              name="identifier"
              required
              defaultValue={srn || ""}
              className="input-field"
              placeholder="e.g. R22EA001 or yourname@reva.edu.in"
              style={{
                background: "#020617",
                color: "#ffffff",
                borderColor: "#334155",
              }}
            />
          </div>

          <div>
            <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
              Password
            </label>
            <PasswordInput
              name="password"
              required
              className="input-field"
              placeholder="Enter your claimed account password"
              iconColor="#94a3b8"
              style={{
                background: "#020617",
                color: "#ffffff",
                borderColor: "#334155",
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="btn btn-accent mt-sm"
            style={{ width: "100%", padding: "0.9rem", fontSize: "0.95rem" }}
          >
            {isPending ? "Verifying Credentials..." : "Sign In & Edit Profile"}
          </button>
        </form>

        <div
          className="flex justify-between items-center mt-lg pt-md"
          style={{ borderTop: "1px solid #1e293b", flexWrap: "wrap", gap: "0.75rem" }}
        >
          <Link href={`/alumni/${id}`} className="text-sm" style={{ color: "#94a3b8" }}>
            ← Return to Public Profile
          </Link>

          <Link href="/claim-profile" className="text-sm font-semibold" style={{ color: "#fb923c" }}>
            Not Claimed Yet? Verify SRN + DOB + OTP →
          </Link>
        </div>
      </div>
    </div>
  );
}

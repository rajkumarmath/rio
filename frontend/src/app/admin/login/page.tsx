"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login, ActionState } from "@/app/actions";
import PasswordInput from "@/components/PasswordInput";

export default function AdminLogin() {
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(login, null);

  return (
    <div className="container py-lg" style={{ maxWidth: "500px", margin: "2rem auto" }}>
      <div
        className="card"
        style={{
          padding: "2.5rem",
          background: "#ffffff",
          border: "1px solid #e5e7eb",
          borderTop: "4px solid #e85d04",
        }}
      >
        <div className="text-center mb-lg">
          <span className="badge-reva-navy mb-xs">REVA UNIVERSITY ADMINISTRATION</span>
          <h1 style={{ fontSize: "1.95rem", marginTop: "0.55rem", color: "#1e293b" }}>
            Administrator Sign In
          </h1>
          <p className="text-secondary text-sm mt-xs">
            Authorized placement cell and portal administrators only.
          </p>
        </div>

        {state?.error && (
          <div
            className="mb-md text-sm text-center"
            style={{
              padding: "0.75rem",
              borderRadius: "6px",
              background: "#fee2e2",
              border: "1px solid #dc2626",
              color: "#991b1b",
              fontWeight: 500,
            }}
          >
            {state.error}
          </div>
        )}

        <form action={formAction} className="flex flex-col gap-md">
          <input
            type="text"
            name="_hp_security_check"
            style={{ display: "none" }}
            tabIndex={-1}
            autoComplete="off"
          />

          <div>
            <label htmlFor="admin-username" className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
              Admin Username / Email
            </label>
            <input
              id="admin-username"
              type="text"
              name="username"
              required
              autoComplete="username"
              className="input-field"
              placeholder="Enter administrator username"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
              Password
            </label>
            <PasswordInput
              id="admin-password"
              name="password"
              required
              autoComplete="current-password"
              className="input-field"
              placeholder="Enter secure password"
            />
          </div>

          <button
            type="submit"
            disabled={pending}
            className="btn btn-primary mt-sm"
            style={{ width: "100%", padding: "0.85rem" }}
          >
            {pending ? "Authenticating Administrator..." : "Sign In to Admin Dashboard"}
          </button>
        </form>

        <div
          className="mt-lg pt-md flex justify-between items-center text-xs"
          style={{ borderTop: "1px solid #f1f5f9", color: "#64748b" }}
        >
          <Link href="/" style={{ color: "#475569", fontWeight: 600 }}>
            &larr; Return to Home
          </Link>
          <Link href="/signin" style={{ color: "#e85d04", fontWeight: 600 }}>
            All Portal Logins &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

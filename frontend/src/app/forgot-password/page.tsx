"use client";

import { useState, useActionState } from "react";
import Link from "next/link";
import {
  initiateForgotPasswordAction,
  resetForgottenPasswordAction,
  ActionState,
} from "@/app/actions";

export default function ForgotPasswordPage() {
  const [initState, initFormAction, isInitPending] = useActionState<ActionState | null, FormData>(
    initiateForgotPasswordAction,
    null
  );
  const [resetState, resetFormAction, isResetPending] = useActionState<ActionState | null, FormData>(
    resetForgottenPasswordAction,
    null
  );

  const [identifier, setIdentifier] = useState("");
  const [dob, setDob] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [backToStep1, setBackToStep1] = useState(false);

  const stepTwoActive = Boolean(initState?.success && initState?.srn && !backToStep1);
  const resolvedSrn = initState?.srn || identifier;

  return (
    <div className="container py-lg" style={{ maxWidth: "660px", margin: "0 auto" }}>
      <div
        className="card"
        style={{
          padding: "2.5rem",
          background: "#111827",
          border: "1px solid rgba(255, 255, 255, 0.1)",
        }}
      >
        <div className="text-center mb-lg">
          <span className="badge-reva-navy mb-xs">ACCOUNT RECOVERY</span>
          <h1 style={{ fontSize: "2rem", marginTop: "0.5rem" }}>Reset Alumni Password</h1>
          <p className="text-secondary text-sm mt-xs">
            Verify your SRN or registered email along with your Date of Birth to receive a 6-digit password reset OTP.
          </p>
        </div>

        {/* Step Indicator */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.75rem",
            marginBottom: "1.75rem",
          }}
        >
          <div
            style={{
              padding: "0.75rem 1rem",
              borderRadius: "6px",
              background: !stepTwoActive ? "#161f33" : "#090d16",
              border: !stepTwoActive ? "1px solid #f97316" : "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <div className="text-xs font-semibold" style={{ color: !stepTwoActive ? "#fb923c" : "#64748b" }}>
              STEP 1
            </div>
            <div className="text-sm font-semibold">Verify SRN / Email &amp; DOB</div>
          </div>

          <div
            style={{
              padding: "0.75rem 1rem",
              borderRadius: "6px",
              background: stepTwoActive ? "#161f33" : "#090d16",
              border: stepTwoActive ? "1px solid #f97316" : "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <div className="text-xs font-semibold" style={{ color: stepTwoActive ? "#fb923c" : "#64748b" }}>
              STEP 2
            </div>
            <div className="text-sm font-semibold">Enter OTP &amp; New Password</div>
          </div>
        </div>

        {!stepTwoActive && (
          <form
            action={(fd) => {
              setBackToStep1(false);
              initFormAction(fd);
            }}
            className="flex flex-col gap-md"
          >
            <input type="text" name="_hp_security_check" style={{ display: "none" }} tabIndex={-1} autoComplete="off" />

            {initState?.error && (
              <div
                style={{
                  padding: "0.85rem 1rem",
                  borderRadius: "6px",
                  background: "rgba(127, 29, 29, 0.35)",
                  border: "1px solid #ef4444",
                  color: "#fca5a5",
                  fontSize: "0.9rem",
                }}
              >
                {initState.error}
              </div>
            )}

            <div>
              <label className="text-sm font-semibold mb-xs block">SRN or Registered Email</label>
              <input
                type="text"
                name="srn_or_email"
                required
                className="input-field"
                placeholder="e.g. R22EA001 or yourname@gmail.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block">Date of Birth</label>
              <input
                type="date"
                name="dob"
                required
                className="input-field"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={isInitPending}
              className="btn btn-accent mt-sm"
              style={{ width: "100%", padding: "0.9rem" }}
            >
              {isInitPending ? "Checking Claimed Record..." : "Send Password Reset OTP"}
            </button>
          </form>
        )}

        {stepTwoActive && (
          <form action={resetFormAction} className="flex flex-col gap-md">
            <input type="hidden" name="srn" value={resolvedSrn} />

            <div
              style={{
                padding: "0.9rem 1rem",
                borderRadius: "6px",
                background: "rgba(56, 189, 248, 0.12)",
                border: "1px solid rgba(56, 189, 248, 0.35)",
                color: "#e0f2fe",
                fontSize: "0.9rem",
              }}
            >
              <div>
                Reset OTP dispatched for <strong>{resolvedSrn}</strong> to{" "}
                <strong>{initState?.masked_email}</strong>.
              </div>
              {initState?.dev_hint && (
                <div className="text-xs mt-xs" style={{ color: "#fb923c" }}>
                  Dev Mode: Check your backend terminal console for the 6-digit reset OTP.
                </div>
              )}
            </div>

            {resetState?.error && (
              <div
                style={{
                  padding: "0.85rem 1rem",
                  borderRadius: "6px",
                  background: "rgba(127, 29, 29, 0.35)",
                  border: "1px solid #ef4444",
                  color: "#fca5a5",
                  fontSize: "0.9rem",
                }}
              >
                {resetState.error}
              </div>
            )}

            <div>
              <label className="text-sm font-semibold mb-xs block">6-Digit OTP</label>
              <input
                type="text"
                name="otp"
                required
                maxLength={6}
                pattern="\d{6}"
                className="input-field"
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                style={{ letterSpacing: "4px", fontWeight: 700, fontSize: "1.08rem" }}
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block">New Password (min 8 chars)</label>
              <input
                type="password"
                name="new_password"
                required
                minLength={8}
                className="input-field"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block">Confirm New Password</label>
              <input
                type="password"
                name="confirm_password"
                required
                minLength={8}
                className="input-field"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <div className="flex gap-sm mt-xs" style={{ flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setBackToStep1(true)}
                className="btn btn-outline"
              >
                ← Back
              </button>
              <button
                type="submit"
                disabled={isResetPending}
                className="btn btn-accent"
                style={{ flex: 1, padding: "0.9rem" }}
              >
                {isResetPending ? "Resetting Password..." : "Reset Password & Sign In"}
              </button>
            </div>
          </form>
        )}

        <div
          className="flex justify-between items-center mt-lg pt-md"
          style={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)", flexWrap: "wrap", gap: "0.75rem" }}
        >
          <Link href="/signin" className="text-sm" style={{ color: "#94a3b8" }}>
            ← Back to Sign In
          </Link>
          <Link href="/claim-profile" className="text-sm font-semibold" style={{ color: "#fb923c" }}>
            Haven&apos;t Claimed Yet? Claim Profile →
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useActionState } from "react";
import Link from "next/link";
import { initiateClaimAction, verifyClaimAction, ActionState } from "@/app/actions";

export default function ClaimProfileClient() {
  const [initState, initFormAction, isInitPending] = useActionState<ActionState | null, FormData>(
    initiateClaimAction,
    null
  );
  const [verifyState, verifyFormAction, isVerifyPending] = useActionState<ActionState | null, FormData>(
    verifyClaimAction,
    null
  );

  const [srn, setSrn] = useState("");
  const [dob, setDob] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetToStep1, setResetToStep1] = useState(false);

  const stepTwoActive = Boolean(initState?.success && initState?.srn && !resetToStep1);
  const verifiedSrn = initState?.srn || srn.trim().toUpperCase();

  return (
    <div className="container py-lg" style={{ maxWidth: "680px", margin: "0 auto" }}>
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
              letterSpacing: "0.5px",
            }}
          >
            SECURE 2-STEP IDENTITY VERIFICATION
          </span>
          <h1 style={{ fontSize: "2.1rem", marginTop: "0.65rem", color: "#ffffff" }}>
            Claim Your REVA Alumni Profile
          </h1>
          <p className="text-sm mt-xs" style={{ color: "#cbd5e1", maxWidth: "520px", margin: "0.5rem auto 0" }}>
            Verify your Student Registration Number (SRN) and Date of Birth, then confirm the 6-digit OTP sent to your registered email.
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
              background: !stepTwoActive ? "#1e293b" : "#020617",
              border: !stepTwoActive ? "1px solid #ea580c" : "1px solid #334155",
            }}
          >
            <div className="text-xs font-semibold" style={{ color: !stepTwoActive ? "#fb923c" : "#94a3b8" }}>
              STEP 1
            </div>
            <div className="text-sm font-semibold" style={{ color: "#f8fafc" }}>
              Verify SRN &amp; Date of Birth
            </div>
          </div>

          <div
            style={{
              padding: "0.75rem 1rem",
              borderRadius: "6px",
              background: stepTwoActive ? "#1e293b" : "#020617",
              border: stepTwoActive ? "1px solid #ea580c" : "1px solid #334155",
            }}
          >
            <div className="text-xs font-semibold" style={{ color: stepTwoActive ? "#fb923c" : "#94a3b8" }}>
              STEP 2
            </div>
            <div className="text-sm font-semibold" style={{ color: "#f8fafc" }}>
              Enter Email OTP &amp; Set Password
            </div>
          </div>
        </div>

        {/* Step 1: SRN + DOB */}
        {!stepTwoActive && (
          <form
            action={(fd) => {
              setResetToStep1(false);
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
                  background: "#450a0a",
                  border: "1px solid #dc2626",
                  color: "#fca5a5",
                  fontSize: "0.9rem",
                  fontWeight: 500,
                }}
              >
                {initState.error}
              </div>
            )}

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                University SRN (Student Registration Number)
              </label>
              <input
                type="text"
                name="srn"
                required
                className="input-field"
                placeholder="e.g. R22EA001"
                value={srn}
                onChange={(e) => setSrn(e.target.value.toUpperCase())}
                style={{
                  background: "#020617",
                  color: "#ffffff",
                  borderColor: "#334155",
                  textTransform: "uppercase",
                }}
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                Date of Birth
              </label>
              <input
                type="date"
                name="dob"
                required
                className="input-field"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                style={{
                  background: "#020617",
                  color: "#ffffff",
                  borderColor: "#334155",
                }}
              />
              <span className="text-xs mt-xs block" style={{ color: "#94a3b8" }}>
                Must match your official REVA University registrar record.
              </span>
            </div>

            <button
              type="submit"
              disabled={isInitPending}
              className="btn btn-accent mt-sm"
              style={{ width: "100%", padding: "0.9rem", fontSize: "0.95rem" }}
            >
              {isInitPending ? "Verifying University Record..." : "Send 6-Digit Verification OTP"}
            </button>
          </form>
        )}

        {/* Step 2: OTP + Password */}
        {stepTwoActive && (
          <form action={verifyFormAction} className="flex flex-col gap-md">
            <input type="hidden" name="srn" value={verifiedSrn} />

            <div
              style={{
                padding: "0.9rem 1rem",
                borderRadius: "6px",
                background: "#1e293b",
                border: "1px solid #3b82f6",
                color: "#dbeafe",
                fontSize: "0.9rem",
              }}
            >
              <div>
                OTP dispatched for <strong>{verifiedSrn}</strong> to{" "}
                <strong>{initState?.masked_email}</strong>.
              </div>
              {initState?.dev_hint && (
                <div className="text-xs mt-xs" style={{ color: "#fb923c" }}>
                  Development Mode: SMTP is not configured; check the backend server terminal for the 6-digit OTP.
                </div>
              )}
            </div>

            {verifyState?.error && (
              <div
                style={{
                  padding: "0.85rem 1rem",
                  borderRadius: "6px",
                  background: "#450a0a",
                  border: "1px solid #dc2626",
                  color: "#fca5a5",
                  fontSize: "0.9rem",
                  fontWeight: 500,
                }}
              >
                {verifyState.error}
              </div>
            )}

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                6-Digit Email OTP
              </label>
              <input
                type="text"
                name="otp"
                required
                maxLength={6}
                pattern="\d{6}"
                className="input-field"
                placeholder="Enter 6-digit code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                style={{
                  background: "#020617",
                  color: "#ffffff",
                  borderColor: "#334155",
                  letterSpacing: "4px",
                  fontWeight: 700,
                  fontSize: "1.1rem",
                }}
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                Create Account Password (min 8 characters)
              </label>
              <input
                type="password"
                name="password"
                required
                minLength={8}
                className="input-field"
                placeholder="Choose a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  background: "#020617",
                  color: "#ffffff",
                  borderColor: "#334155",
                }}
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#e2e8f0" }}>
                Confirm Password
              </label>
              <input
                type="password"
                name="confirm_password"
                required
                minLength={8}
                className="input-field"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                style={{
                  background: "#020617",
                  color: "#ffffff",
                  borderColor: "#334155",
                }}
              />
            </div>

            <div className="flex gap-sm mt-xs" style={{ flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setResetToStep1(true)}
                className="btn btn-outline"
                style={{ background: "#020617", color: "#cbd5e1", borderColor: "#334155" }}
              >
                ← Change SRN
              </button>
              <button
                type="submit"
                disabled={isVerifyPending}
                className="btn btn-accent"
                style={{ flex: 1, padding: "0.9rem" }}
              >
                {isVerifyPending ? "Verifying OTP..." : "Verify OTP & Claim Profile"}
              </button>
            </div>
          </form>
        )}

        <div
          className="flex justify-between items-center mt-lg pt-md"
          style={{ borderTop: "1px solid #1e293b", flexWrap: "wrap", gap: "0.75rem" }}
        >
          <Link href="/alumni" className="text-sm" style={{ color: "#94a3b8" }}>
            ← Browse Alumni Directory
          </Link>
          <Link href="/signin" className="text-sm font-semibold" style={{ color: "#fb923c" }}>
            Already Claimed? Sign In →
          </Link>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { initiateClaimAction, verifyClaimAction, ActionState } from "@/app/actions";

export default function ClaimProfileClient() {
  const searchParams = useSearchParams();
  const initialSrn = (searchParams.get("srn") || "").trim().toUpperCase();

  const [initState, initFormAction, isInitPending] = useActionState<ActionState | null, FormData>(
    initiateClaimAction,
    null
  );
  const [verifyState, verifyFormAction, isVerifyPending] = useActionState<ActionState | null, FormData>(
    verifyClaimAction,
    null
  );

  const [srn, setSrn] = useState(initialSrn);
  const [dob, setDob] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [resetToStep1, setResetToStep1] = useState(false);

  const stepTwoActive = Boolean(initState?.success && initState?.srn && !resetToStep1);
  const verifiedSrn = initState?.srn || srn.trim().toUpperCase();

  const handleResendPersonalOtp = () => {
    const fd = new FormData();
    fd.set("srn", verifiedSrn);
    fd.set("dob", dob);
    fd.set("prefer_personal", "1");
    initFormAction(fd);
  };

  return (
    <div className="container py-lg" style={{ maxWidth: "680px", margin: "0 auto" }}>
      <div
        className="card"
        style={{
          padding: "2.5rem",
          background: "#ffffff",
          color: "#1e293b",
          border: "1px solid #e5e7eb",
          borderTop: "4px solid #e85d04",
        }}
      >
        <div className="text-center mb-lg">
          <span
            style={{
              display: "inline-block",
              padding: "0.25rem 0.75rem",
              borderRadius: "4px",
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              color: "#c2410c",
              fontSize: "0.75rem",
              fontWeight: 700,
              letterSpacing: "0.5px",
            }}
          >
            SECURE 2-STEP IDENTITY VERIFICATION
          </span>
          <h1 style={{ fontSize: "2.1rem", marginTop: "0.65rem", color: "#1e293b" }}>
            Claim Your REVA Alumni Profile
          </h1>
          <p className="text-sm mt-xs" style={{ color: "#64748b", maxWidth: "520px", margin: "0.5rem auto 0" }}>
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
              background: !stepTwoActive ? "#fff7ed" : "#f8f9fa",
              border: !stepTwoActive ? "1px solid #e85d04" : "1px solid #e5e7eb",
            }}
          >
            <div className="text-xs font-semibold" style={{ color: !stepTwoActive ? "#c2410c" : "#64748b" }}>
              STEP 1
            </div>
            <div className="text-sm font-semibold" style={{ color: "#1e293b" }}>
              Verify SRN &amp; Date of Birth
            </div>
          </div>

          <div
            style={{
              padding: "0.75rem 1rem",
              borderRadius: "6px",
              background: stepTwoActive ? "#fff7ed" : "#f8f9fa",
              border: stepTwoActive ? "1px solid #e85d04" : "1px solid #e5e7eb",
            }}
          >
            <div className="text-xs font-semibold" style={{ color: stepTwoActive ? "#c2410c" : "#64748b" }}>
              STEP 2
            </div>
            <div className="text-sm font-semibold" style={{ color: "#1e293b" }}>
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
                  background: "#fee2e2",
                  border: "1px solid #dc2626",
                  color: "#991b1b",
                  fontSize: "0.9rem",
                  fontWeight: 500,
                }}
              >
                {initState.error}
              </div>
            )}

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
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
                  textTransform: "uppercase",
                }}
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
                Date of Birth
              </label>
              <input
                type="date"
                name="dob"
                required
                className="input-field"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
              <span className="text-xs mt-xs block" style={{ color: "#64748b" }}>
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
                background: "#fff7ed",
                border: "1px solid #fed7aa",
                color: "#1e293b",
                fontSize: "0.9rem",
              }}
            >
              <div>
                OTP dispatched for <strong>{verifiedSrn}</strong> to{" "}
                <strong>{initState?.masked_email}</strong>.
              </div>
              {initState?.can_switch_to_personal && (
                <div className="mt-xs">
                  <button
                    type="button"
                    onClick={handleResendPersonalOtp}
                    disabled={isInitPending}
                    style={{
                      background: "transparent",
                      border: "none",
                      padding: 0,
                      color: "#c2410c",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      textDecoration: "underline",
                      cursor: "pointer",
                    }}
                  >
                    Didn&apos;t receive it? Send OTP to personal email instead
                  </button>
                </div>
              )}
              {initState?.dev_hint && (
                <div className="text-xs mt-xs" style={{ color: "#c2410c", fontWeight: 600 }}>
                  Development Mode: Email provider not configured; check the backend server terminal for the 6-digit OTP.
                </div>
              )}
            </div>

            {verifyState?.error && (
              <div
                style={{
                  padding: "0.85rem 1rem",
                  borderRadius: "6px",
                  background: "#fee2e2",
                  border: "1px solid #dc2626",
                  color: "#991b1b",
                  fontSize: "0.9rem",
                  fontWeight: 500,
                }}
              >
                {verifyState.error}
              </div>
            )}

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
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
                  letterSpacing: "4px",
                  fontWeight: 700,
                  fontSize: "1.1rem",
                }}
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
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
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-xs block" style={{ color: "#1e293b" }}>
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
              />
            </div>

            {/* Optional Profile Photo Upload Right Below Password */}
            <div
              style={{
                padding: "0.95rem 1rem",
                background: "#f8f9fa",
                borderRadius: "6px",
                border: "1px solid #e5e7eb",
              }}
            >
              <label
                htmlFor="claim-avatar-upload"
                className="text-sm font-semibold mb-xs block"
                style={{ color: "#1e293b" }}
              >
                Add Profile Photo (Optional)
              </label>
              <div className="flex items-center gap-md" style={{ flexWrap: "wrap" }}>
                {avatarPreviewUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={avatarPreviewUrl}
                    alt="Selected profile photo preview"
                    className="avatar-circle"
                    style={{ width: "56px", height: "56px", border: "2px solid #e85d04" }}
                  />
                )}
                <label
                  htmlFor="claim-avatar-upload"
                  className="btn btn-outline"
                  style={{ cursor: "pointer", padding: "0.45rem 0.9rem", fontSize: "0.84rem" }}
                >
                  {avatarPreviewUrl ? "Change Profile Photo" : "Add Profile Photo"}
                </label>
                <input
                  id="claim-avatar-upload"
                  type="file"
                  name="avatar_file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAvatarPreviewUrl(URL.createObjectURL(file));
                    } else {
                      setAvatarPreviewUrl(null);
                    }
                  }}
                />
                <span className="text-xs" style={{ color: "#64748b" }}>
                  JPG, PNG, or WebP up to 3 MB
                </span>
              </div>
            </div>

            <div className="flex gap-sm mt-xs" style={{ flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setResetToStep1(true)}
                className="btn btn-outline"
              >
                &larr; Change SRN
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
          style={{ borderTop: "1px solid #e5e7eb", flexWrap: "wrap", gap: "0.75rem" }}
        >
          <Link href="/alumni" className="text-sm" style={{ color: "#64748b" }}>
            &larr; Browse Alumni Directory
          </Link>
          <Link href="/signin" className="text-sm font-semibold" style={{ color: "#e85d04" }}>
            Already Claimed? Sign In &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

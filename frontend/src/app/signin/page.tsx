"use client";

import { useState, useActionState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { login, loginAlumni, ActionState } from "@/app/actions";
import PasswordInput from "@/components/PasswordInput";

type Role = "alumni" | "admin" | "faculty" | "student";
const VALID_ROLES: Role[] = ["alumni", "admin", "faculty", "student"];

function SignInContent() {
  const searchParams = useSearchParams();
  const passwordWasReset = searchParams.get("reset") === "1";
  const rawRoleParam = searchParams.get("role");
  const roleParam = rawRoleParam?.toLowerCase() as Role | undefined;
  const resolvedRole: Role = roleParam && VALID_ROLES.includes(roleParam) ? roleParam : "alumni";

  const [tabOverride, setTabOverride] = useState<{ param: string | null; role: Role } | null>(null);
  const role: Role = tabOverride && tabOverride.param === (rawRoleParam ?? null) ? tabOverride.role : resolvedRole;
  const [adminState, adminFormAction, isAdminPending] = useActionState<ActionState | null, FormData>(login, null);
  const [alumniState, alumniFormAction, isAlumniPending] = useActionState<ActionState | null, FormData>(loginAlumni, null);

  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [alumniIdentifier, setAlumniIdentifier] = useState("");
  const [alumniPassword, setAlumniPassword] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [studentSrn, setStudentSrn] = useState("");
  const [portalMessage, setPortalMessage] = useState<string | null>(null);

  const handleRoleGateway = (roleName: string, destination: string) => {
    setPortalMessage(`Redirecting ${roleName} to verified REVA portal...`);
    setTimeout(() => {
      window.location.href = destination;
    }, 350);
  };

  return (
    <div className="container py-lg" style={{ maxWidth: "680px", margin: "0 auto" }}>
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
          <span className="badge-reva-navy mb-xs">REVA UNIVERSITY PORTAL</span>
          <h1 style={{ fontSize: "2.15rem", marginTop: "0.5rem", color: "#1e293b" }}>Sign In to AlumniSphere</h1>
          <p className="text-secondary text-sm mt-xs">
            Select your institutional role to access authorized university tools.
          </p>
        </div>

        {passwordWasReset && (
          <div
            className="mb-md text-sm text-center"
            style={{
              padding: "0.85rem 1rem",
              borderRadius: "6px",
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              color: "#c2410c",
              fontWeight: 600,
            }}
          >
            Password reset complete. Sign in below using your SRN or registered email and new password.
          </div>
        )}

        {/* 4 Role Tabs */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "6px",
            background: "#f1f5f9",
            padding: "6px",
            borderRadius: "8px",
            border: "1px solid #e2e8f0",
            marginBottom: "1.75rem",
          }}
        >
          {(
            [
              { id: "alumni", label: "Alumni", activeBg: "#e85d04" },
              { id: "admin", label: "Admin", activeBg: "#1e293b" },
              { id: "faculty", label: "Faculty", activeBg: "#d97706" },
              { id: "student", label: "Student", activeBg: "#334155" },
            ] as const
          ).map((tab) => {
            const active = role === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTabOverride({ param: rawRoleParam ?? null, role: tab.id });
                  setPortalMessage(null);
                }}
                style={{
                  padding: "0.65rem 0.5rem",
                  border: "none",
                  borderRadius: "6px",
                  fontWeight: 600,
                  fontSize: "0.86rem",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  background: active ? tab.activeBg : "transparent",
                  color: active ? "#ffffff" : "#475569",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {portalMessage && (
          <div
            className="mb-md text-center text-sm"
            style={{
              padding: "0.75rem",
              borderRadius: "6px",
              background: "#fff7ed",
              border: "1px solid #fed7aa",
              color: "#c2410c",
              fontWeight: 600,
            }}
          >
            {portalMessage}
          </div>
        )}

        {/* ALUMNI LOGIN */}
        {role === "alumni" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.2rem" }}>Alumni Account Login</h2>
              <p className="text-secondary text-sm mt-xs">
                Sign in with your university SRN or registered email after completing profile verification.
              </p>
            </div>

            {alumniState?.error && (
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
                {alumniState.error}
              </div>
            )}

            <form action={alumniFormAction} className="flex flex-col gap-md">
              <input type="text" name="_hp_security_check" style={{ display: "none" }} tabIndex={-1} autoComplete="off" />

              <div>
                <label className="text-sm font-semibold mb-xs block">SRN or Registered Email</label>
                <input
                  type="text"
                  name="identifier"
                  required
                  autoComplete="username"
                  className="input-field"
                  placeholder="e.g. R22EA001 or yourname@reva.edu.in"
                  value={alumniIdentifier}
                  onChange={(e) => setAlumniIdentifier(e.target.value)}
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-xs">
                  <label className="text-sm font-semibold">Password</label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold"
                    style={{ color: "#e85d04" }}
                  >
                    Forgot Password?
                  </Link>
                </div>
                <PasswordInput
                  name="password"
                  required
                  autoComplete="current-password"
                  className="input-field"
                  placeholder="Enter your password"
                  value={alumniPassword}
                  onChange={(e) => setAlumniPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={isAlumniPending}
                className="btn btn-accent mt-xs"
                style={{ width: "100%", padding: "0.85rem" }}
              >
                {isAlumniPending ? "Verifying Credentials..." : "Sign In & Manage Profile"}
              </button>

              <div
                style={{
                  margin: "1rem 0 0.25rem 0",
                  textAlign: "center",
                  borderTop: "1px solid #e5e7eb",
                  position: "relative",
                }}
              >
                <span
                  style={{
                    position: "relative",
                    top: "-0.75rem",
                    background: "#ffffff",
                    padding: "0 0.9rem",
                    color: "#64748b",
                    fontSize: "0.75rem",
                  }}
                >
                  FIRST-TIME GRADUATE?
                </span>
              </div>

              <Link
                href="/claim-profile"
                className="btn btn-outline text-center"
                style={{ width: "100%", padding: "0.8rem", color: "#c2410c", borderColor: "#e85d04" }}
              >
                Claim Profile via SRN + DOB + OTP &rarr;
              </Link>
            </form>
          </div>
        )}

        {/* ADMIN LOGIN */}
        {role === "admin" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.2rem" }}>Administrator Sign In</h2>
              <p className="text-secondary text-sm mt-xs">
                Manage multi-sheet Excel imports, alumni directory records, and university announcements.
              </p>
            </div>

            {adminState?.error && (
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
                {adminState.error}
              </div>
            )}

            <form action={adminFormAction} className="flex flex-col gap-md">
              <input type="text" name="_hp_security_check" style={{ display: "none" }} tabIndex={-1} autoComplete="off" />

              <div>
                <label className="text-sm font-semibold mb-xs block">Admin Username / Email</label>
                <input
                  type="text"
                  name="username"
                  required
                  autoComplete="username"
                  className="input-field"
                  placeholder="Enter administrator username"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-semibold mb-xs block">Password</label>
                <PasswordInput
                  name="password"
                  required
                  autoComplete="current-password"
                  className="input-field"
                  placeholder="Enter secure password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={isAdminPending}
                className="btn btn-primary mt-sm"
                style={{ width: "100%", padding: "0.85rem" }}
              >
                {isAdminPending ? "Authenticating Administrator..." : "Sign In to Admin Dashboard"}
              </button>
            </form>
          </div>
        )}

        {/* FACULTY GATEWAY */}
        {role === "faculty" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.2rem" }}>Faculty &amp; Placement Cell Access</h2>
              <p className="text-secondary text-sm mt-xs">
                Review cohort placement breakdowns, recruiting companies, and alumni industry contacts.
              </p>
            </div>

            <div className="flex flex-col gap-md">
              <div>
                <label className="text-sm font-semibold mb-xs block">Faculty Employee ID / Email</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. FAC-AIML-1042"
                  value={facultyId}
                  onChange={(e) => setFacultyId(e.target.value)}
                />
              </div>

              <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => handleRoleGateway("Faculty Coordinator", "/analytics")}
                  className="btn btn-primary"
                  style={{ flex: 1, padding: "0.8rem" }}
                >
                  Open Placement Analytics →
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleGateway("Faculty Member", "/alumni")}
                  className="btn btn-outline"
                  style={{ flex: 1, padding: "0.8rem" }}
                >
                  Browse Directory
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STUDENT GATEWAY */}
        {role === "student" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.2rem" }}>Student Gateway</h2>
              <p className="text-secondary text-sm mt-xs">
                Find alumni mentors by skill topic and explore active referral openings.
              </p>
            </div>

            <div className="flex flex-col gap-md">
              <div>
                <label className="text-sm font-semibold mb-xs block">Student SRN</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="e.g. R23EA014"
                  value={studentSrn}
                  onChange={(e) => setStudentSrn(e.target.value.toUpperCase())}
                />
              </div>

              <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => handleRoleGateway("Student", "/alumni?open_to_mentor=true")}
                  className="btn btn-primary"
                  style={{ flex: 1, padding: "0.8rem" }}
                >
                  Find Alumni Mentors →
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleGateway("Student", "/referrals")}
                  className="btn btn-accent"
                  style={{ flex: 1, padding: "0.8rem" }}
                >
                  Browse Referrals →
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="container py-lg text-center text-secondary">Loading Sign In...</div>}>
      <SignInContent />
    </Suspense>
  );
}

"use client";

import { useState, useActionState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { login, loginAlumni, ActionState } from "@/app/actions";
import PasswordInput from "@/components/PasswordInput";

type PortalTab = "alumni_student" | "admin";
type SubPortal = "alumni" | "student" | "faculty";

function UnifiedLoginContent() {
  const searchParams = useSearchParams();
  const passwordWasReset = searchParams.get("reset") === "1";
  const rawPortal = (searchParams.get("portal") || searchParams.get("role") || "").toLowerCase();

  const initialTab: PortalTab = rawPortal === "admin" ? "admin" : "alumni_student";
  const initialSub: SubPortal =
    rawPortal === "student" ? "student" : rawPortal === "faculty" ? "faculty" : "alumni";

  const [tabOverride, setTabOverride] = useState<{ param: string; tab: PortalTab } | null>(null);
  const [subOverride, setSubOverride] = useState<{ param: string; sub: SubPortal } | null>(null);

  const activeTab: PortalTab =
    tabOverride && tabOverride.param === rawPortal ? tabOverride.tab : initialTab;
  const activeSub: SubPortal =
    subOverride && subOverride.param === rawPortal ? subOverride.sub : initialSub;

  const [adminState, adminFormAction, isAdminPending] = useActionState<ActionState | null, FormData>(
    login,
    null
  );
  const [alumniState, alumniFormAction, isAlumniPending] = useActionState<ActionState | null, FormData>(
    loginAlumni,
    null
  );

  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [alumniIdentifier, setAlumniIdentifier] = useState("");
  const [alumniPassword, setAlumniPassword] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [studentSrn, setStudentSrn] = useState("");
  const [portalMessage, setPortalMessage] = useState<string | null>(null);

  const handleGatewayRedirect = (roleName: string, destination: string) => {
    setPortalMessage(`Opening ${roleName} portal...`);
    setTimeout(() => {
      window.location.href = destination;
    }, 300);
  };

  return (
    <div className="container py-lg" style={{ maxWidth: "660px", margin: "1.5rem auto" }}>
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
          <span className="badge-reva-navy mb-xs">REVA UNIVERSITY UNIFIED PORTAL</span>
          <h1 style={{ fontSize: "2.05rem", marginTop: "0.55rem", color: "#1e293b" }}>
            Sign In to REVA AlumniSphere
          </h1>
          <p className="text-secondary text-sm mt-xs">
            Choose your portal below to sign in, claim your graduate SRN, or manage university records.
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
            Password reset complete. Sign in below with your SRN or registered email and new password.
          </div>
        )}

        {/* Primary Two-Portal Selector */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "8px",
            background: "#f1f5f9",
            padding: "6px",
            borderRadius: "8px",
            border: "1px solid #e2e8f0",
            marginBottom: "1.5rem",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setTabOverride({ param: rawPortal, tab: "alumni_student" });
              setPortalMessage(null);
            }}
            style={{
              padding: "0.7rem 0.75rem",
              border: "none",
              borderRadius: "6px",
              fontWeight: 700,
              fontSize: "0.9rem",
              cursor: "pointer",
              background: activeTab === "alumni_student" ? "#e85d04" : "transparent",
              color: activeTab === "alumni_student" ? "#ffffff" : "#475569",
              transition: "all 0.2s ease",
            }}
          >
            Alumni / Student Portal
          </button>

          <button
            type="button"
            onClick={() => {
              setTabOverride({ param: rawPortal, tab: "admin" });
              setPortalMessage(null);
            }}
            style={{
              padding: "0.7rem 0.75rem",
              border: "none",
              borderRadius: "6px",
              fontWeight: 700,
              fontSize: "0.9rem",
              cursor: "pointer",
              background: activeTab === "admin" ? "#1e293b" : "transparent",
              color: activeTab === "admin" ? "#ffffff" : "#475569",
              transition: "all 0.2s ease",
            }}
          >
            Admin Login
          </button>
        </div>

        {/* ALUMNI / STUDENT / FACULTY PORTAL */}
        {activeTab === "alumni_student" && (
          <div>
            {/* Secondary Role Switcher inside Alumni/Student Portal */}
            <div
              className="flex gap-xs mb-md"
              style={{ flexWrap: "wrap", borderBottom: "1px solid #f1f5f9", paddingBottom: "0.85rem" }}
            >
              {(
                [
                  { id: "alumni", label: "Alumni Account" },
                  { id: "student", label: "Student Directory Gateway" },
                  { id: "faculty", label: "Faculty Access" },
                ] as const
              ).map((item) => {
                const isSelected = activeSub === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSubOverride({ param: rawPortal, sub: item.id });
                      setPortalMessage(null);
                    }}
                    style={{
                      padding: "0.42rem 0.85rem",
                      borderRadius: "6px",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      cursor: "pointer",
                      border: isSelected ? "1px solid #e85d04" : "1px solid #e2e8f0",
                      background: isSelected ? "#fff7ed" : "#ffffff",
                      color: isSelected ? "#c2410c" : "#475569",
                    }}
                  >
                    {item.label}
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

            {activeSub === "alumni" && (
              <div>
                <div className="mb-md">
                  <h2 style={{ fontSize: "1.18rem" }}>Alumni Sign In</h2>
                  <p className="text-secondary text-sm mt-xs">
                    Sign in with your university SRN or registered email after completing SRN profile claiming.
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
                  <input
                    type="text"
                    name="_hp_security_check"
                    style={{ display: "none" }}
                    tabIndex={-1}
                    autoComplete="off"
                  />

                  <div>
                    <label htmlFor="alumni-identifier" className="text-sm font-semibold mb-xs block">
                      SRN or Registered Email
                    </label>
                    <input
                      id="alumni-identifier"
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
                      <label htmlFor="alumni-password" className="text-sm font-semibold">
                        Password
                      </label>
                      <Link href="/forgot-password" className="text-xs font-semibold" style={{ color: "#e85d04" }}>
                        Forgot Password?
                      </Link>
                    </div>
                    <PasswordInput
                      id="alumni-password"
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
                    {isAlumniPending ? "Authenticating..." : "Sign In & Manage Profile"}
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

            {activeSub === "student" && (
              <div>
                <div className="mb-md">
                  <h2 style={{ fontSize: "1.18rem" }}>Student Gateway</h2>
                  <p className="text-secondary text-sm mt-xs">
                    Browse opted-in alumni mentors by specialization and explore active internship/job referrals.
                  </p>
                </div>

                <div className="flex flex-col gap-md">
                  <div>
                    <label htmlFor="student-srn" className="text-sm font-semibold mb-xs block">
                      Student SRN
                    </label>
                    <input
                      id="student-srn"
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
                      onClick={() => handleGatewayRedirect("Student Mentorship", "/alumni?open_to_mentor=true")}
                      className="btn btn-primary"
                      style={{ flex: 1, padding: "0.8rem" }}
                    >
                      Find Alumni Mentors &rarr;
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGatewayRedirect("Referrals Board", "/referrals")}
                      className="btn btn-accent"
                      style={{ flex: 1, padding: "0.8rem" }}
                    >
                      Browse Referrals &rarr;
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeSub === "faculty" && (
              <div>
                <div className="mb-md">
                  <h2 style={{ fontSize: "1.18rem" }}>Faculty &amp; Placement Cell Access</h2>
                  <p className="text-secondary text-sm mt-xs">
                    Review cohort placement analytics, recruiting companies, and alumni industry connections.
                  </p>
                </div>

                <div className="flex flex-col gap-md">
                  <div>
                    <label htmlFor="faculty-id" className="text-sm font-semibold mb-xs block">
                      Faculty Employee ID / Email
                    </label>
                    <input
                      id="faculty-id"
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
                      onClick={() => handleGatewayRedirect("Placement Analytics", "/analytics")}
                      className="btn btn-primary"
                      style={{ flex: 1, padding: "0.8rem" }}
                    >
                      Open Placement Analytics &rarr;
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGatewayRedirect("Alumni Directory", "/alumni")}
                      className="btn btn-outline"
                      style={{ flex: 1, padding: "0.8rem" }}
                    >
                      Browse Directory
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ADMIN LOGIN */}
        {activeTab === "admin" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.18rem" }}>Administrator Sign In</h2>
              <p className="text-secondary text-sm mt-xs">
                Manage multi-sheet Excel imports, directory records, CMS sections, and university announcements.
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
              <input
                type="text"
                name="_hp_security_check"
                style={{ display: "none" }}
                tabIndex={-1}
                autoComplete="off"
              />

              <div>
                <label htmlFor="admin-username" className="text-sm font-semibold mb-xs block">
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
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="text-sm font-semibold mb-xs block">
                  Password
                </label>
                <PasswordInput
                  id="admin-password"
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
      </div>
    </div>
  );
}

export default function UnifiedLoginPage() {
  return (
    <Suspense fallback={<div className="container py-lg text-center text-secondary">Loading Portal Login...</div>}>
      <UnifiedLoginContent />
    </Suspense>
  );
}

"use client";

import { useState, useActionState } from "react";
import Link from "next/link";
import { login, loginAlumni, ActionState } from "@/app/actions";

type Role = "admin" | "alumni" | "faculty" | "student";

export default function SignInPage() {
  const [role, setRole] = useState<Role>("alumni");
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
    setPortalMessage(`Redirecting ${roleName} to verified public directory...`);
    setTimeout(() => {
      window.location.href = destination;
    }, 400);
  };

  return (
    <div className="container py-lg" style={{ maxWidth: "680px", margin: "0 auto" }}>
      <div className="card" style={{ padding: "2.5rem" }}>
        <div className="text-center mb-lg">
          <span className="badge-reva-navy mb-xs" style={{ display: "inline-block" }}>
            REVA UNIVERSITY PORTAL
          </span>
          <h1 style={{ fontSize: "2.2rem", marginTop: "0.5rem", color: "var(--primary-color)" }}>
            Sign In to AlumniSphere
          </h1>
          <p className="text-secondary text-sm mt-xs">
            Select your institutional role to access authorized university tools and network resources.
          </p>
        </div>

        {/* 4 Role Switcher Buttons */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "8px",
            background: "var(--bg-color)",
            padding: "8px",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--neu-inset)",
            marginBottom: "2rem",
          }}
        >
          <button
            type="button"
            onClick={() => { setRole("admin"); setPortalMessage(null); }}
            style={{
              padding: "0.75rem 0.5rem",
              border: "none",
              borderRadius: "var(--radius-md)",
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "6px",
              transition: "all 0.25s ease",
              background: role === "admin" ? "var(--primary-color)" : "transparent",
              color: role === "admin" ? "#ffffff" : "var(--text-secondary)",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
            <span>Admin</span>
          </button>

          <button
            type="button"
            onClick={() => { setRole("alumni"); setPortalMessage(null); }}
            style={{
              padding: "0.75rem 0.5rem",
              border: "none",
              borderRadius: "var(--radius-md)",
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "6px",
              transition: "all 0.25s ease",
              background: role === "alumni" ? "var(--accent-color)" : "transparent",
              color: role === "alumni" ? "#ffffff" : "var(--text-secondary)",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
              <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
            </svg>
            <span>Alumni</span>
          </button>

          <button
            type="button"
            onClick={() => { setRole("faculty"); setPortalMessage(null); }}
            style={{
              padding: "0.75rem 0.5rem",
              border: "none",
              borderRadius: "var(--radius-md)",
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "6px",
              transition: "all 0.25s ease",
              background: role === "faculty" ? "#1d4ed8" : "transparent",
              color: role === "faculty" ? "#ffffff" : "var(--text-secondary)",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
            </svg>
            <span>Faculty</span>
          </button>

          <button
            type="button"
            onClick={() => { setRole("student"); setPortalMessage(null); }}
            style={{
              padding: "0.75rem 0.5rem",
              border: "none",
              borderRadius: "var(--radius-md)",
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "6px",
              transition: "all 0.25s ease",
              background: role === "student" ? "#0f172a" : "transparent",
              color: role === "student" ? "#ffffff" : "var(--text-secondary)",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
            <span>Student</span>
          </button>
        </div>

        {portalMessage && (
          <div
            className="mb-md text-center text-sm"
            style={{
              padding: "0.75rem",
              borderRadius: "var(--radius-md)",
              background: "#0f172a",
              color: "#f8fafc",
              fontWeight: 600,
            }}
          >
            {portalMessage}
          </div>
        )}

        {/* ROLE 1: ADMIN LOGIN */}
        {role === "admin" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.25rem" }}>Administrator Sign In</h2>
              <p className="text-secondary text-sm mt-xs">
                Enter your administrative credentials to manage workbook imports, alumni records, and announcements.
              </p>
            </div>

            {adminState?.error && (
              <div
                className="mb-md text-sm text-center"
                style={{
                  padding: "0.75rem",
                  borderRadius: "var(--radius-md)",
                  background: "rgba(239, 68, 68, 0.1)",
                  color: "#dc2626",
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
                <input
                  type="password"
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
                style={{ width: "100%", padding: "0.9rem" }}
              >
                {isAdminPending ? "Authenticating Administrator..." : "Sign In to Admin Dashboard"}
              </button>
            </form>
          </div>
        )}

        {/* ROLE 2: ALUMNI AUTHENTICATION */}
        {role === "alumni" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.25rem" }}>Alumni Account Login</h2>
              <p className="text-secondary text-sm mt-xs">
                Sign in with your university SRN or registered email after completing OTP profile verification.
              </p>
            </div>

            {alumniState?.error && (
              <div
                className="mb-md text-sm text-center"
                style={{
                  padding: "0.75rem",
                  borderRadius: "var(--radius-md)",
                  background: "rgba(239, 68, 68, 0.1)",
                  color: "#dc2626",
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
                <label className="text-sm font-semibold mb-xs block">Password</label>
                <input
                  type="password"
                  name="password"
                  required
                  autoComplete="current-password"
                  className="input-field"
                  placeholder="Enter your alumni password"
                  value={alumniPassword}
                  onChange={(e) => setAlumniPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={isAlumniPending}
                className="btn btn-accent mt-xs"
                style={{ width: "100%", padding: "0.9rem" }}
              >
                {isAlumniPending ? "Verifying Credentials..." : "Sign In & Manage Profile"}
              </button>

              <div
                style={{
                  margin: "1.25rem 0 0.5rem 0",
                  textAlign: "center",
                  borderTop: "1px solid var(--border-color)",
                  position: "relative",
                }}
              >
                <span
                  style={{
                    position: "relative",
                    top: "-0.75rem",
                    background: "var(--surface-color)",
                    padding: "0 1rem",
                    color: "var(--text-secondary)",
                    fontSize: "0.8rem",
                  }}
                >
                  FIRST-TIME GRADUATE?
                </span>
              </div>

              <Link
                href="/claim-profile"
                className="btn btn-outline text-center"
                style={{
                  width: "100%",
                  padding: "0.85rem",
                  borderColor: "var(--accent-color)",
                  color: "var(--accent-color)",
                  fontWeight: 600,
                }}
              >
                Claim Profile via SRN + DOB + OTP →
              </Link>
            </form>
          </div>
        )}

        {/* ROLE 3: FACULTY PORTAL */}
        {role === "faculty" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.25rem" }}>Faculty &amp; Coordinator Access</h2>
              <p className="text-secondary text-sm mt-xs">
                Explore placement statistics, department cohorts, and alumni industry speakers.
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
                  style={{ flex: 1, padding: "0.85rem", background: "#1d4ed8" }}
                >
                  Open Placement Analytics →
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleGateway("Faculty Member", "/alumni")}
                  className="btn btn-outline"
                  style={{ flex: 1, padding: "0.85rem" }}
                >
                  Browse Directory
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ROLE 4: STUDENT PORTAL */}
        {role === "student" && (
          <div>
            <div className="mb-md">
              <h2 style={{ fontSize: "1.25rem" }}>Student Gateway</h2>
              <p className="text-secondary text-sm mt-xs">
                Discover alumni mentors by topic, explore hiring referrals, and inspect company placement insights.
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
                  style={{ flex: 1, padding: "0.85rem" }}
                >
                  Find Alumni Mentors →
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleGateway("Student", "/referrals")}
                  className="btn btn-accent"
                  style={{ flex: 1, padding: "0.85rem" }}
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

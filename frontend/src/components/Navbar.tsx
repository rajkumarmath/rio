"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { clearAuthCookiesAction } from "@/app/actions";
import NotificationBell from "./NotificationBell";

export interface NavbarUserBadge {
  role: "alumni";
  alumniId: number;
  label: string;
  href: string;
}

type IconKind =
  | "home"
  | "directory"
  | "analytics"
  | "referrals"
  | "mentorship"
  | "services"
  | "announcements"
  | "about"
  | "contact"
  | "student"
  | "alumni"
  | "claim"
  | "admin";

function DrawerIcon({ kind }: { kind: IconKind }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    style: { flexShrink: 0 },
  };

  switch (kind) {
    case "home":
      return (
        <svg {...common}>
          <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5z" />
        </svg>
      );
    case "directory":
      return (
        <svg {...common}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "analytics":
      return (
        <svg {...common}>
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
    case "referrals":
      return (
        <svg {...common}>
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
        </svg>
      );
    case "mentorship":
      return (
        <svg {...common}>
          <path d="M22 10v6M2 10l10-5 10 5-10 5-10-5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case "services":
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      );
    case "announcements":
      return (
        <svg {...common}>
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    case "about":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      );
    case "contact":
      return (
        <svg {...common}>
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
      );
    case "student":
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "alumni":
      return (
        <svg {...common}>
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          <polyline points="10 17 15 12 10 7" />
          <line x1="15" y1="12" x2="3" y2="12" />
        </svg>
      );
    case "claim":
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="8.5" cy="7" r="4" />
          <polyline points="17 11 19 13 23 9" />
        </svg>
      );
    case "admin":
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
  }
}

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/alumni", label: "Alumni Directory" },
  { href: "/analytics", label: "Placements & Analytics" },
  { href: "/referrals", label: "Jobs & Referrals" },
  { href: "/mentorship", label: "Mentorship" },
];

const DRAWER_EXPLORE_ITEMS: Array<{ href: string; label: string; icon: IconKind }> = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/alumni", label: "Alumni Directory", icon: "directory" },
  { href: "/analytics", label: "Placements & Analytics", icon: "analytics" },
  { href: "/referrals", label: "Jobs & Referrals", icon: "referrals" },
  { href: "/mentorship", label: "Mentorship", icon: "mentorship" },
  { href: "/services", label: "Alumni Assist & Services", icon: "services" },
  { href: "/announcements", label: "Announcements", icon: "announcements" },
  { href: "/about", label: "About Us", icon: "about" },
  { href: "/contact", label: "Contact Us", icon: "contact" },
];

const DRAWER_PORTAL_ITEMS: Array<{
  href: string;
  label: string;
  subtitle: string;
  icon: IconKind;
  accent?: boolean;
}> = [
    {
      href: "/signin?role=student",
      label: "Student Login",
      subtitle: "Search alumni directory & mentors",
      icon: "student",
    },
    {
      href: "/signin?role=alumni",
      label: "Alumni Login",
      subtitle: "Manage profile, mentorship & referrals",
      icon: "alumni",
    },
    {
      href: "/claim-profile",
      label: "Claim Profile",
      subtitle: "Verify SRN & DOB to activate account",
      icon: "claim",
      accent: true,
    },
    {
      href: "/admin/login",
      label: "Admin Login",
      subtitle: "Placement cell & portal administration",
      icon: "admin",
    },
  ];

export default function Navbar({ userBadge = null }: { userBadge?: NavbarUserBadge | null }) {
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const [clientLoggedOut, setClientLoggedOut] = useState(false);
  const drawerRef = useRef<HTMLElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  const drawerOpen = drawerPath === pathname;
  const activeBadge = clientLoggedOut ? null : userBadge;

  const isActive = (href: string) => {
    const cleanPath = href.split("?")[0];
    return cleanPath === "/" ? pathname === "/" : pathname === cleanPath || pathname.startsWith(`${cleanPath}/`);
  };

  const closeDrawer = () => setDrawerPath(null);

  const handleLogout = async () => {
    const authKeys = [
      "alumni_token",
      "admin_token",
      "access_token",
      "token",
      "user",
      "alumni_user",
      "admin_user",
      "role",
      "srn",
    ];
    try {
      for (const key of authKeys) {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      }
      document.cookie = "access_token=; Max-Age=0; path=/;";
      document.cookie = "alumni_token=; Max-Age=0; path=/;";
      document.cookie = "admin_token=; Max-Age=0; path=/;";
      document.cookie = "alumni_session=; Max-Age=0; path=/;";
    } catch {
      // Ignore storage/cookie access errors
    }

    setClientLoggedOut(true);
    setDrawerPath(null);
    window.dispatchEvent(new CustomEvent("auth-changed", { detail: { loggedOut: true } }));

    await clearAuthCookiesAction().catch(() => undefined);
    router.push("/");
    router.refresh();
  };

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDrawerPath(null);
      }
    };
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        drawerRef.current &&
        !drawerRef.current.contains(target) &&
        toggleBtnRef.current &&
        !toggleBtnRef.current.contains(target)
      ) {
        setDrawerPath(null);
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [drawerOpen]);

  useEffect(() => {
    const handleAuthChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ loggedOut?: boolean }>).detail;
      if (detail?.loggedOut) {
        setClientLoggedOut(true);
        setDrawerPath(null);
      } else {
        setClientLoggedOut(false);
        router.refresh();
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === null ||
        ["alumni_token", "admin_token", "access_token", "token", "alumni_user", "srn"].includes(e.key)
      ) {
        router.refresh();
      }
    };

    window.addEventListener("auth-changed", handleAuthChanged);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("auth-changed", handleAuthChanged);
      window.removeEventListener("storage", handleStorage);
    };
  }, [router]);

  return (
    <header style={{ position: "sticky", top: 0, zIndex: 100, backgroundColor: "#ffffff" }}>
      {/* Top Deep-Charcoal Utility Bar */}
      <div
        style={{
          backgroundColor: "#1e293b",
          color: "#cbd5e1",
          fontSize: "0.78rem",
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <div
          className="container flex justify-between items-center"
          style={{ minHeight: "36px", padding: "0.35rem 1rem", flexWrap: "wrap", gap: "0.5rem" }}
        >
          <div className="flex items-center gap-md" style={{ flexWrap: "wrap" }}>
            <a href="mailto:alumni@reva.edu.in" style={{ color: "#f8fafc", fontWeight: 500 }}>
              alumni@reva.edu.in
            </a>
            <span style={{ color: "#64748b" }}>|</span>
            <span style={{ color: "#cbd5e1" }}>+91-90211 90211 / 080-46966966</span>
          </div>

          <div className="flex items-center gap-md">
            <Link href="/about" style={{ color: "#cbd5e1", fontSize: "0.78rem" }}>
              About Us
            </Link>
            <Link href="/contact" style={{ color: "#cbd5e1", fontSize: "0.78rem" }}>
              Contact Us
            </Link>
          </div>
        </div>
      </div>

      {/* Crisp Institutional Main Header */}
      <div
        className="container flex justify-between items-center"
        style={{ minHeight: "74px", padding: "0.55rem 1rem", gap: "1rem" }}
      >
        <Link
          href="/"
          className="flex items-center gap-sm"
          style={{ color: "#111827", textDecoration: "none", flexShrink: 0 }}
        >
          <Image
            src="/logo.png"
            alt="REVA University Official Crest"
            width={48}
            height={48}
            style={{ objectFit: "contain" }}
            priority
          />
          <div style={{ lineHeight: 1.15 }}>
            <span style={{ fontSize: "1.18rem", fontWeight: 800, letterSpacing: "-0.4px", display: "block" }}>
              REVA AlumniSphere
            </span>
            <span style={{ fontSize: "0.66rem", fontWeight: 700, color: "#e85d04", letterSpacing: "0.5px" }}>
              REVA UNIVERSITY ALUMNI PORTAL
            </span>
          </div>
        </Link>

        {/* Clean Uncluttered Desktop Links */}
        <nav
          aria-label="Primary navigation"
          className="desktop-nav"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.35rem",
          }}
        >
          {DESKTOP_NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  padding: "0.45rem 0.78rem",
                  fontSize: "0.86rem",
                  fontWeight: active ? 700 : 500,
                  borderRadius: "6px",
                  color: active ? "#e85d04" : "#1e293b",
                  background: active ? "#fff7ed" : "transparent",
                  borderBottom: active ? "2px solid #e85d04" : "2px solid transparent",
                  whiteSpace: "nowrap",
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Side: Live Notification Bell (if authenticated) + Clean Three-Bar Hamburger Menu */}
        <div className="flex items-center gap-sm" style={{ flexShrink: 0 }}>
          <NotificationBell />

          <button
            ref={toggleBtnRef}
            type="button"
            onClick={() => setDrawerPath((prev) => (prev === pathname ? null : pathname))}
            aria-label={drawerOpen ? "Close navigation drawer" : "Open navigation drawer"}
            aria-expanded={drawerOpen}
            aria-controls="site-nav-drawer"
            className="hamburger-trigger"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
              height: "42px",
              padding: "0 0.85rem",
              background: drawerOpen ? "#fff7ed" : "#ffffff",
              border: drawerOpen ? "1px solid #e85d04" : "1px solid #d1d5db",
              borderRadius: "8px",
              cursor: "pointer",
              color: drawerOpen ? "#e85d04" : "#1e293b",
              fontWeight: 600,
              fontSize: "0.84rem",
              transition: "all 0.2s ease",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
            <span className="menu-btn-label">Menu</span>
          </button>
        </div>
      </div>

      {/* Backdrop Overlay */}
      <div
        onClick={closeDrawer}
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(15, 23, 42, 0.48)",
          backdropFilter: "blur(2px)",
          zIndex: 999,
          opacity: drawerOpen ? 1 : 0,
          pointerEvents: drawerOpen ? "auto" : "none",
          transition: "opacity 0.24s ease",
        }}
      />

      {/* Slide-Out Responsive Drawer */}
      <aside
        id="site-nav-drawer"
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="REVA AlumniSphere Navigation Menu"
        aria-hidden={!drawerOpen}
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          width: "350px",
          maxWidth: "90vw",
          backgroundColor: "#ffffff",
          zIndex: 1000,
          boxShadow: "-10px 0 35px rgba(15, 23, 42, 0.18)",
          transform: drawerOpen ? "translateX(0)" : "translateX(100%)",
          pointerEvents: drawerOpen ? "auto" : "none",
          transition: "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Drawer Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "1rem 1.25rem",
            borderBottom: "1px solid #e5e7eb",
            background: "#f8fafc",
          }}
        >
          <Link
            href="/"
            onClick={closeDrawer}
            style={{ display: "flex", alignItems: "center", gap: "0.65rem", textDecoration: "none", color: "#111827" }}
          >
            <Image
              src="/reva-icon-512.png"
              alt="REVA University Logo"
              width={32}
              height={32}
              style={{ borderRadius: "6px", border: "1px solid #e5e7eb" }}
            />
            <div>
              <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "#111827", lineHeight: 1.15 }}>
                REVA AlumniSphere
              </div>
              <div style={{ fontSize: "0.66rem", fontWeight: 700, color: "#e85d04", letterSpacing: "0.4px" }}>
                DIRECTORY &amp; PORTALS
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close navigation menu"
            style={{
              width: "36px",
              height: "36px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "8px",
              border: "1px solid #e2e8f0",
              background: "#ffffff",
              color: "#334155",
              cursor: "pointer",
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Scrollable Drawer Body */}
        <div style={{ flex: 1, overflowY: "auto", padding: "1.1rem 1.25rem", display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {/* Authenticated Alumni Account Box */}
          {activeBadge && (
            <div
              style={{
                padding: "0.9rem 1rem",
                borderRadius: "10px",
                background: "#1e293b",
                color: "#ffffff",
                borderLeft: "4px solid #e85d04",
              }}
            >
              <div style={{ fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.06em", color: "#cbd5e1", fontWeight: 700 }}>
                Signed In Alumni Account
              </div>
              <div style={{ fontSize: "1rem", fontWeight: 800, marginTop: "2px", marginBottom: "0.75rem" }}>
                {activeBadge.label}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <Link
                  href={`/alumni/${activeBadge.alumniId}`}
                  onClick={closeDrawer}
                  className="btn"
                  style={{ width: "100%", padding: "0.48rem 0.75rem", fontSize: "0.82rem", justifyContent: "flex-start" }}
                >
                  View My Profile
                </Link>
                <Link
                  href={`/alumni/${activeBadge.alumniId}/edit`}
                  onClick={closeDrawer}
                  className="btn btn-accent"
                  style={{ width: "100%", padding: "0.48rem 0.75rem", fontSize: "0.82rem", justifyContent: "flex-start" }}
                >
                  Edit My Profile
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "0.48rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid rgba(252, 165, 165, 0.35)",
                    background: "rgba(185, 28, 28, 0.25)",
                    color: "#fecaca",
                    fontWeight: 600,
                    fontSize: "0.82rem",
                    cursor: "pointer",
                  }}
                >
                  Logout
                </button>
              </div>
            </div>
          )}

          {/* Group 1: University Navigation */}
          <div>
            <div
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "#64748b",
                marginBottom: "0.55rem",
                paddingLeft: "0.35rem",
              }}
            >
              Navigation
            </div>
            <nav style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
              {DRAWER_EXPLORE_ITEMS.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={closeDrawer}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.75rem",
                      padding: "0.62rem 0.75rem",
                      borderRadius: "8px",
                      fontSize: "0.9rem",
                      fontWeight: active ? 700 : 500,
                      color: active ? "#e85d04" : "#1e293b",
                      background: active ? "#fff7ed" : "transparent",
                      border: active ? "1px solid #fed7aa" : "1px solid transparent",
                    }}
                  >
                    <span style={{ color: active ? "#e85d04" : "#64748b", display: "inline-flex" }}>
                      <DrawerIcon kind={item.icon} />
                    </span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Group 2: Portals & Logins */}
          <div style={{ borderTop: "1px solid #e5e7eb", paddingTop: "1rem" }}>
            <div
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "#64748b",
                marginBottom: "0.6rem",
                paddingLeft: "0.35rem",
              }}
            >
              Portals &amp; Logins
            </div>
            <nav style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
              {DRAWER_PORTAL_ITEMS.map((portal) => (
                <Link
                  key={portal.href}
                  href={portal.href}
                  onClick={closeDrawer}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.75rem",
                    padding: "0.68rem 0.8rem",
                    borderRadius: "8px",
                    textDecoration: "none",
                    background: portal.accent ? "#fff7ed" : "#f8fafc",
                    border: portal.accent ? "1px solid #fb923c" : "1px solid #e2e8f0",
                    color: portal.accent ? "#c2410c" : "#1e293b",
                  }}
                >
                  <span
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "6px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: portal.accent ? "#e85d04" : "#e2e8f0",
                      color: portal.accent ? "#ffffff" : "#1e293b",
                      flexShrink: 0,
                    }}
                  >
                    <DrawerIcon kind={portal.icon} />
                  </span>
                  <div style={{ lineHeight: 1.25 }}>
                    <div style={{ fontSize: "0.88rem", fontWeight: 700 }}>{portal.label}</div>
                    <div style={{ fontSize: "0.73rem", color: portal.accent ? "#9a3412" : "#64748b", fontWeight: 400 }}>
                      {portal.subtitle}
                    </div>
                  </div>
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Drawer Footer */}
        <div
          style={{
            padding: "0.85rem 1.25rem",
            borderTop: "1px solid #e5e7eb",
            background: "#f8fafc",
            fontSize: "0.74rem",
            color: "#64748b",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>REVA University &bull; Bengaluru</span>
          <Link href="/privacy" onClick={closeDrawer} style={{ color: "#475569", fontSize: "0.74rem" }}>
            Privacy
          </Link>
        </div>
      </aside>

      <style>{`
        .hamburger-trigger:hover {
          border-color: #e85d04 !important;
          color: #e85d04 !important;
          background: #fff7ed !important;
        }
        @media (max-width: 960px) {
          .desktop-nav {
            display: none !important;
          }
          .menu-btn-label {
            display: none;
          }
        }
      `}</style>
    </header>
  );
}

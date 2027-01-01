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

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/alumni", label: "Directory" },
  { href: "/analytics", label: "Analytics" },
  { href: "/referrals", label: "Referrals" },
  { href: "/mentorship", label: "Mentorship" },
  { href: "/services", label: "Services" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact Us" },
];

export default function Navbar({ userBadge = null }: { userBadge?: NavbarUserBadge | null }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [clientLoggedOut, setClientLoggedOut] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  const activeBadge = clientLoggedOut ? null : userBadge;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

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
    setMenuOpen(false);
    setMobileOpen(false);
    window.dispatchEvent(new CustomEvent("auth-changed", { detail: { loggedOut: true } }));

    await clearAuthCookiesAction().catch(() => undefined);
    window.location.href = "/";
  };

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    const handleAuthChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ loggedOut?: boolean }>).detail;
      if (detail?.loggedOut) {
        setClientLoggedOut(true);
        setMenuOpen(false);
        setMobileOpen(false);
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

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    window.addEventListener("auth-changed", handleAuthChanged);
    window.addEventListener("storage", handleStorage);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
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

      {/* Crisp White Main Navigation */}
      <div
        className="container flex justify-between items-center"
        style={{ minHeight: "74px", padding: "0.55rem 1rem" }}
      >
        <Link
          href="/"
          className="flex items-center gap-sm"
          style={{ color: "#111827", textDecoration: "none" }}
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

        {/* Desktop Links (Strictly NO public Admin link/button) */}
        <nav
          className="desktop-nav"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.2rem",
            flexWrap: "wrap",
          }}
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  padding: "0.42rem 0.72rem",
                  fontSize: "0.85rem",
                  fontWeight: active ? 700 : 500,
                  borderRadius: "6px",
                  color: active ? "#e85d04" : "#1e293b",
                  background: active ? "#fff7ed" : "transparent",
                  borderBottom: active ? "2px solid #e85d04" : "2px solid transparent",
                }}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="flex items-center gap-xs" style={{ marginLeft: "0.35rem" }}>
            <NotificationBell />
          {activeBadge ? (
            <div ref={dropdownRef} style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="btn btn-primary"
                style={{
                  padding: "0.48rem 0.9rem",
                  fontSize: "0.84rem",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>{activeBadge.label}</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="z-50"
                  style={{
                    position: "absolute",
                    right: 0,
                    top: "calc(100% + 8px)",
                    minWidth: "220px",
                    backgroundColor: "#ffffff",
                    border: "1px solid #e5e7eb",
                    borderRadius: "8px",
                    boxShadow: "0 10px 25px rgba(15, 23, 42, 0.14)",
                    padding: "0.4rem",
                    zIndex: 9999,
                  }}
                >
                  <Link
                    href={`/alumni/${activeBadge.alumniId}`}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    style={{
                      display: "block",
                      padding: "0.55rem 0.8rem",
                      borderRadius: "6px",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      color: "#1e293b",
                    }}
                  >
                    View My Profile
                  </Link>
                  <Link
                    href={`/alumni/${activeBadge.alumniId}/edit`}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    style={{
                      display: "block",
                      padding: "0.55rem 0.8rem",
                      borderRadius: "6px",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                      color: "#e85d04",
                    }}
                  >
                    Edit My Profile
                  </Link>
                  <hr style={{ margin: "0.35rem 0", borderColor: "#f1f5f9" }} />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleLogout();
                    }}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "0.55rem 0.8rem",
                      borderRadius: "6px",
                      border: "none",
                      background: "transparent",
                      fontSize: "0.84rem",
                      fontWeight: 600,
                      color: "#991b1b",
                      cursor: "pointer",
                    }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
              <Link
              href="/signin"
              className="btn btn-accent"
              style={{ padding: "0.48rem 1rem", fontSize: "0.84rem" }}
            >
              Sign In / Claim Profile
            </Link>
          )}
          </div>
        </nav>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="mobile-toggle"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          style={{
            display: "none",
            background: "#ffffff",
            border: "1px solid #d1d5db",
            borderRadius: "6px",
            padding: "0.5rem",
            cursor: "pointer",
            color: "#1e293b",
          }}
        >
          {mobileOpen ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="mobile-menu"
          style={{
            backgroundColor: "#ffffff",
            borderTop: "1px solid #e5e7eb",
            padding: "1rem",
          }}
        >
          <nav style={{ display: "flex", flexDirection: "column", gap: "0.45rem" }}>
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="btn btn-outline"
                  style={{
                    width: "100%",
                    justifyContent: "flex-start",
                    borderColor: active ? "#e85d04" : undefined,
                    color: active ? "#e85d04" : undefined,
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
            {activeBadge ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", paddingTop: "0.4rem", borderTop: "1px solid #e5e7eb" }}>
                <Link
                  href={`/alumni/${activeBadge.alumniId}`}
                  onClick={() => setMobileOpen(false)}
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                >
                  View My Profile ({activeBadge.label})
                </Link>
                <Link
                  href={`/alumni/${activeBadge.alumniId}/edit`}
                  onClick={() => setMobileOpen(false)}
                  className="btn btn-accent"
                  style={{ width: "100%" }}
                >
                  Edit My Profile
                </Link>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleLogout();
                  }}
                  className="btn btn-outline"
                  style={{ width: "100%", color: "#991b1b", borderColor: "#fca5a5", background: "#fee2e2" }}
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                href="/signin"
                onClick={() => setMobileOpen(false)}
                className="btn btn-accent"
                style={{ width: "100%" }}
              >
                Sign In / Claim Profile
              </Link>
            )}
          </nav>
        </div>
      )}

      <style>{`
        @media (max-width: 1080px) {
          .desktop-nav {
            display: none !important;
          }
          .mobile-toggle {
            display: inline-flex !important;
          }
        }
      `}</style>
    </header>
  );
}

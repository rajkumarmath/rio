"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

export interface NavbarUserBadge {
  role: "admin" | "alumni";
  label: string;
  href: string;
}

const NAV_ITEMS = [
  { href: "/alumni", label: "Directory" },
  { href: "/analytics", label: "Analytics" },
  { href: "/referrals", label: "Referrals" },
  { href: "/mentorship", label: "Mentorship" },
  { href: "/claim-profile", label: "Claim Profile" },
];

export default function Navbar({ userBadge = null }: { userBadge?: NavbarUserBadge | null }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 100,
        backgroundColor: "rgba(7, 13, 25, 0.88)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
      }}
    >
      <div
        className="container flex justify-between items-center"
        style={{ minHeight: "76px", padding: "0.6rem 1rem" }}
      >
        <Link
          href="/"
          className="flex items-center gap-sm"
          style={{
            fontSize: "1.22rem",
            fontWeight: 700,
            color: "#f8fafc",
            textDecoration: "none",
          }}
        >
          <Image
            src="/logo.png"
            alt="REVA University Official Crest"
            width={46}
            height={46}
            style={{ objectFit: "contain", borderRadius: "6px", background: "#ffffff", padding: "2px" }}
            priority
          />
          <div style={{ lineHeight: 1.15 }}>
            <span style={{ letterSpacing: "-0.4px", display: "block" }}>REVA AlumniSphere</span>
            <span style={{ fontSize: "0.68rem", fontWeight: 600, color: "#f37021", letterSpacing: "0.5px" }}>
              OFFICIAL ALUMNI NETWORK
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav
          className="desktop-nav"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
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
                  padding: "0.45rem 0.85rem",
                  fontSize: "0.86rem",
                  fontWeight: active ? 700 : 500,
                  borderRadius: "6px",
                  color: active ? "#ffffff" : "#cbd5e1",
                  background: active ? "rgba(243, 112, 33, 0.22)" : "transparent",
                  border: active ? "1px solid rgba(243, 112, 33, 0.55)" : "1px solid transparent",
                }}
              >
                {item.label}
              </Link>
            );
          })}

          {userBadge ? (
            <Link
              href={userBadge.href}
              className="btn btn-primary"
              style={{ padding: "0.48rem 1rem", fontSize: "0.84rem" }}
            >
              {userBadge.label}
            </Link>
          ) : (
            <Link
              href="/signin"
              className="btn btn-accent"
              style={{ padding: "0.48rem 1.1rem", fontSize: "0.86rem" }}
            >
              Sign In
            </Link>
          )}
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
            background: "#0e172a",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            borderRadius: "6px",
            padding: "0.55rem",
            cursor: "pointer",
            color: "#f8fafc",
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
            backgroundColor: "#070d19",
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            padding: "1rem",
          }}
        >
          <nav style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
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
                    borderColor: active ? "#f37021" : undefined,
                    color: active ? "#f37021" : undefined,
                  }}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/services"
              onClick={() => setMobileOpen(false)}
              className="btn btn-outline"
              style={{ width: "100%", justifyContent: "flex-start" }}
            >
              Alumni Assist &amp; Services
            </Link>
            {userBadge ? (
              <Link
                href={userBadge.href}
                onClick={() => setMobileOpen(false)}
                className="btn btn-primary"
                style={{ width: "100%" }}
              >
                {userBadge.label}
              </Link>
            ) : (
              <Link
                href="/signin"
                onClick={() => setMobileOpen(false)}
                className="btn btn-accent"
                style={{ width: "100%" }}
              >
                Sign In to Portal
              </Link>
            )}
          </nav>
        </div>
      )}

      <style>{`
        @media (max-width: 960px) {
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

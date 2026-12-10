import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import NavbarAuth from "@/components/NavbarAuth";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import AnalyticsProvider from "@/components/AnalyticsProvider";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://alumni.reva.edu.in"),
  title: {
    default: "REVA AlumniSphere | Official Alumni Network of REVA University",
    template: "%s | REVA AlumniSphere",
  },
  description:
    "Official global alumni platform of REVA University, Rukmini Knowledge Park, Bengaluru. Discover verified graduates, explore placement analytics, and connect with mentors.",
  keywords: [
    "REVA University",
    "REVA Alumni",
    "Bengaluru",
    "Rukmini Knowledge Park",
    "RUAA",
    "Mentorship",
    "Placement Analytics",
    "AIML",
    "AI&DS",
  ],
  authors: [{ name: "REVA University Alumni Association" }],
  creator: "REVA University",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/logo.png",
  },
  openGraph: {
    title: "REVA AlumniSphere - Official University Alumni Network",
    description:
      "Connect with verified graduates from REVA University. Explore placement analytics, mentorship, and referrals.",
    url: "https://alumni.reva.edu.in",
    siteName: "REVA AlumniSphere",
    images: [
      {
        url: "/reva_campus_main.jpg",
        width: 1200,
        height: 630,
        alt: "REVA University Rukmini Knowledge Park Campus",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "REVA AlumniSphere - Official University Alumni Network",
    description: "Connect with verified graduates from REVA University.",
    images: ["/reva_campus_main.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Suspense fallback={<Navbar userBadge={null} />}>
          <NavbarAuth />
        </Suspense>

        <main style={{ minHeight: "calc(100vh - 76px - 170px)", padding: "1.25rem 0 3rem 0" }}>
          {children}
        </main>

        <footer style={{ padding: "2.25rem 0", marginTop: "auto", borderTop: "1px solid var(--border-color)" }}>
          <div className="container flex flex-col items-center gap-xs text-center">
            <div className="flex items-center gap-xs mb-xs" style={{ flexWrap: "wrap", justifyContent: "center" }}>
              <span className="badge-reva-navy">NAAC A+ ACCREDITED</span>
              <span className="badge-mentor">35,000+ GLOBAL ALUMNI</span>
              <span className="badge-claimed">RUAA OFFICIAL PORTAL</span>
            </div>

            <p style={{ fontWeight: 700, color: "#f8fafc", fontSize: "0.98rem" }}>
              &copy; 2026 REVA UNIVERSITY &bull; REVA University Alumni Association (RUAA)
            </p>
            <p className="text-sm" style={{ color: "#cbd5e1" }}>
              Rukmini Knowledge Park, Kattigenahalli, Yelahanka, Bengaluru, Karnataka, India - 560064
            </p>
            <p className="text-xs" style={{ color: "#94a3b8" }}>
              Support: <a href="mailto:alumni@reva.edu.in" style={{ color: "#f37021" }}>alumni@reva.edu.in</a> &bull;{" "}
              <a href="mailto:support@reva.edu.in" style={{ color: "#38bdf8" }}>support@reva.edu.in</a> &bull; Govt. of Karnataka Act No. 13 of 2013
            </p>

            <div
              className="flex items-center justify-center gap-md mt-sm pt-xs"
              style={{
                borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                width: "100%",
                maxWidth: "620px",
                flexWrap: "wrap",
              }}
            >
              <Link href="/privacy" className="text-xs" style={{ color: "#94a3b8" }}>
                Privacy Policy
              </Link>
              <span style={{ color: "#334155" }}>&bull;</span>
              <Link href="/terms" className="text-xs" style={{ color: "#94a3b8" }}>
                Terms &amp; Conditions
              </Link>
              <span style={{ color: "#334155" }}>&bull;</span>
              <Link href="/association" className="text-xs" style={{ color: "#94a3b8" }}>
                About RUAA
              </Link>
              <span style={{ color: "#334155" }}>&bull;</span>
              <Link href="/services" className="text-xs" style={{ color: "#94a3b8" }}>
                Alumni Assist &amp; Services
              </Link>
              <span style={{ color: "#334155" }}>&bull;</span>
              <Link href="/analytics" className="text-xs" style={{ color: "#94a3b8" }}>
                Placement Analytics
              </Link>
            </div>
          </div>
        </footer>

        <CookieConsentBanner />
        <Suspense fallback={null}>
          <AnalyticsProvider />
        </Suspense>
      </body>
    </html>
  );
}

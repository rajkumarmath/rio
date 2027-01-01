import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import NavbarAuth from "@/components/NavbarAuth";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import AnalyticsProvider from "@/components/AnalyticsProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://rioweb-one.vercel.app"),
  alternates: {
    canonical: "./",
  },
  title: {
    default: "REVA University | AlumniSphere",
    template: "%s | REVA University AlumniSphere",
  },
  description:
    "Official alumni network of REVA University, Bengaluru. Discover verified graduates, placement analytics, alumni mentorship, and active career referrals.",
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
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/favicon.ico",
  },
  openGraph: {
    title: "REVA University | AlumniSphere",
    description:
      "Connect with verified graduates from REVA University. Explore placement analytics, mentorship, and referrals.",
    url: "https://rioweb-one.vercel.app",
    siteName: "REVA University",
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
    title: "REVA University | AlumniSphere",
    description: "Connect with verified graduates from REVA University.",
    images: ["/reva_campus_main.jpg"],
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "REVA University",
  alternateName: "REVA AlumniSphere",
  url: "https://rioweb-one.vercel.app",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script type="application/ld+json">{JSON.stringify(websiteJsonLd)}</script>
      </head>
      <body>
        <Suspense fallback={<Navbar userBadge={null} />}>
          <NavbarAuth />
        </Suspense>

        <main style={{ minHeight: "calc(100vh - 76px - 170px)", padding: "1.25rem 0 3rem 0" }}>
          {children}
        </main>

        <footer style={{ padding: "2.5rem 0", marginTop: "auto" }}>
          <div className="container flex flex-col items-center gap-xs text-center">
            <div className="flex items-center gap-xs mb-xs" style={{ flexWrap: "wrap", justifyContent: "center" }}>
              <span className="badge-reva-navy">NAAC A+ ACCREDITED</span>
              <span className="badge-mentor">35,000+ GLOBAL ALUMNI</span>
            </div>

            <p style={{ fontWeight: 700, color: "#ffffff", fontSize: "1rem" }}>
              &copy; 2026 REVA UNIVERSITY &bull; REVA University Alumni Association (RUAA)
            </p>
            <p className="text-sm" style={{ color: "#e2e8f0" }}>
              Rukmini Knowledge Park, Kattigenahalli, Yelahanka, Bengaluru - 560064, Karnataka, India
            </p>
            <p className="text-xs" style={{ color: "#cbd5e1" }}>
              Phone: +91-90211 90211 / 080-46966966 &bull;{" "}
              <a href="mailto:alumni@reva.edu.in" style={{ color: "#fb923c" }}>alumni@reva.edu.in</a> &bull;{" "}
              <a href="mailto:support@reva.edu.in" style={{ color: "#fb923c" }}>support@reva.edu.in</a>
            </p>

            <div
              className="flex items-center justify-center gap-md mt-sm pt-xs"
              style={{
                borderTop: "1px solid rgba(255, 255, 255, 0.14)",
                width: "100%",
                maxWidth: "660px",
                flexWrap: "wrap",
              }}
            >
              <Link href="/about" className="text-xs" style={{ color: "#cbd5e1" }}>
                About Us
              </Link>
              <span style={{ color: "#64748b" }}>&bull;</span>
              <Link href="/contact" className="text-xs" style={{ color: "#cbd5e1" }}>
                Contact Us
              </Link>
              <span style={{ color: "#64748b" }}>&bull;</span>
              <Link href="/services" className="text-xs" style={{ color: "#cbd5e1" }}>
                Alumni Assist &amp; Services
              </Link>
              <span style={{ color: "#64748b" }}>&bull;</span>
              <Link href="/privacy" className="text-xs" style={{ color: "#cbd5e1" }}>
                Privacy Policy
              </Link>
              <span style={{ color: "#64748b" }}>&bull;</span>
              <Link href="/terms" className="text-xs" style={{ color: "#cbd5e1" }}>
                Terms &amp; Conditions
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

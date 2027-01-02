import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import NavbarAuth from "@/components/NavbarAuth";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import AnalyticsProvider from "@/components/AnalyticsProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://revagrads.vercel.app"),
  applicationName: "REVA AlumniSphere",
  alternates: {
    canonical: "./",
  },
  title: {
    default: "REVA AlumniSphere",
    template: "%s | REVA AlumniSphere",
  },
  description:
    "Official alumni network of REVA University, Bengaluru. Discover REVA University graduate profiles, placement analytics, alumni mentorship, and career referrals.",
  keywords: [
    "REVA AlumniSphere",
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
  publisher: "REVA University",
  verification: {
    other: {
      "msvalidate.01": "067BA3237805FEFBE93410C4E04FFCA5",
    },
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-144.png", type: "image/png", sizes: "144x144" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "REVA AlumniSphere",
    description:
      "Official alumni network of REVA University, Bengaluru. Discover REVA University graduate profiles, placement analytics, alumni mentorship, and career referrals.",
    url: "https://revagrads.vercel.app",
    siteName: "REVA AlumniSphere",
    images: [
      {
        url: "/images/campus/reva-1.jpg",
        width: 1200,
        height: 630,
        alt: "REVA University Main Entrance Gate — Rukmini Knowledge Park",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "REVA AlumniSphere",
    description:
      "Official alumni network of REVA University, Bengaluru. Discover REVA University graduate profiles, placement analytics, alumni mentorship, and career referrals.",
    images: ["/images/campus/reva-1.jpg"],
  },
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://revagrads.vercel.app/#website",
      name: "REVA AlumniSphere",
      alternateName: ["REVA University Alumni Network", "REVA University"],
      url: "https://revagrads.vercel.app",
      publisher: { "@id": "https://revagrads.vercel.app/#organization" },
      potentialAction: {
        "@type": "SearchAction",
        target: "https://revagrads.vercel.app/alumni?search={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "CollegeOrUniversity",
      "@id": "https://revagrads.vercel.app/#organization",
      name: "REVA University",
      alternateName: "REVA University Alumni Association (RUAA)",
      url: "https://revagrads.vercel.app",
      logo: {
        "@type": "ImageObject",
        url: "https://revagrads.vercel.app/reva-icon-512.png",
        width: 512,
        height: 512,
      },
      email: "alumni@reva.edu.in",
      telephone: "+91-9021190211",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Rukmini Knowledge Park, Kattigenahalli, Yelahanka",
        addressLocality: "Bengaluru",
        addressRegion: "Karnataka",
        postalCode: "560064",
        addressCountry: "IN",
      },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
          }}
        />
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

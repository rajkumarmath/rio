import Link from "next/link";
import Image from "next/image";
import { getAnnouncements, getAlumni, getAssociationInfo, Announcement } from "@/lib/api";

export const instant = false;

export default async function Home() {
  let recentAnnouncements: Announcement[] = [];
  let alumniTotal = 0;

  try {
    const [annData, alumniData] = await Promise.all([
      getAnnouncements(1, 3),
      getAlumni({ limit: 1 }),
    ]);
    recentAnnouncements = annData.items || [];
    alumniTotal = alumniData.total || 0;
    await getAssociationInfo();
  } catch (error) {
    console.error("Failed to load homepage data", error);
  }

  return (
    <div>
      {/* Hero Section */}
      <section style={{ padding: "2rem 0 3rem 0", textAlign: "center" }}>
        <div className="container flex flex-col items-center gap-md">
          <div
            className="card"
            style={{
              padding: "3.5rem 2rem",
              borderRadius: "10px",
              width: "100%",
              maxWidth: "1020px",
              background: "linear-gradient(180deg, #161f33 0%, #111827 100%)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
            }}
          >
            <div className="flex justify-center items-center gap-xs mb-md" style={{ flexWrap: "wrap" }}>
              <span className="badge-reva-navy">REVA UNIVERSITY</span>
              <span className="badge-mentor">NAAC A+ ACCREDITED</span>
              <span className="badge-claimed">
                {alumniTotal > 0 ? `${alumniTotal} VERIFIED RECORDS` : "GLOBAL ALUMNI NETWORK"}
              </span>
            </div>

            <h1 style={{ fontSize: "3rem", marginBottom: "0.75rem", color: "#f8fafc" }}>
              Welcome to REVA AlumniSphere
            </h1>
            <p
              className="text-secondary"
              style={{ fontSize: "1.12rem", maxWidth: "700px", margin: "0 auto", lineHeight: 1.65 }}
            >
              The official networking, placement analytics, and mentorship platform for graduates of Rukmini Knowledge Park. Connect with peers, discover company referrals, and verify your alumni profile via SRN and OTP.
            </p>

            <div className="flex justify-center gap-md mt-lg" style={{ flexWrap: "wrap" }}>
              <Link href="/alumni" className="btn btn-accent" style={{ padding: "0.82rem 1.8rem", fontSize: "0.98rem" }}>
                Explore Directory →
              </Link>
              <Link href="/analytics" className="btn btn-primary" style={{ padding: "0.82rem 1.8rem", fontSize: "0.98rem" }}>
                Placement Analytics
              </Link>
              <Link href="/claim-profile" className="btn btn-outline" style={{ padding: "0.82rem 1.8rem", color: "#fb923c" }}>
                Claim Your Profile
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Campus Visual Showcase */}
      <section className="container mb-lg">
        <div
          className="card"
          style={{
            padding: 0,
            overflow: "hidden",
            position: "relative",
            borderRadius: "10px",
            border: "1px solid rgba(255, 255, 255, 0.1)",
          }}
        >
          <div style={{ position: "relative", height: "400px", width: "100%" }}>
            <Image
              src="/reva_campus_main.jpg"
              alt="REVA University Rukmini Knowledge Park Campus Aerial View"
              fill
              style={{ objectFit: "cover" }}
              priority
            />
            <div
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                right: 0,
                background: "linear-gradient(to top, rgba(9, 13, 22, 0.96) 0%, rgba(9, 13, 22, 0.65) 60%, transparent 100%)",
                padding: "2.25rem 2rem",
                color: "#ffffff",
              }}
            >
              <span className="badge-mentor" style={{ marginBottom: "0.5rem", display: "inline-block" }}>
                45-ACRE GREEN CAMPUS &bull; RUKMINI KNOWLEDGE PARK
              </span>
              <h2 style={{ color: "#ffffff", fontSize: "1.9rem", margin: "0.25rem 0" }}>
                Rukmini Knowledge Park - The Iconic REVA Campus
              </h2>
              <p style={{ color: "#cbd5e1", maxWidth: "780px", fontSize: "0.96rem", lineHeight: 1.55 }}>
                Spread across 45 lush acres in Yelahanka, Bengaluru, REVA University features the Central Library, Sir M. Visvesvaraya &amp; Swami Vivekananda Academic Blocks, REVA NEST Incubation Centre, and advanced research laboratories.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Role Gateways (Strictly Burnt Orange + Electric Indigo/Cyan, Zero Green) */}
      <section className="container mb-lg">
        <div className="text-center mb-md">
          <h2 style={{ fontSize: "1.6rem" }}>Institutional Gateways</h2>
          <p className="text-secondary text-sm">Select your role to access authorized university tools</p>
        </div>

        <div className="grid gap-md" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <Link href="/signin" className="card flex flex-col items-center text-center" style={{ padding: "1.65rem 1rem" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "52px",
                height: "52px",
                borderRadius: "50%",
                background: "rgba(99, 102, 241, 0.16)",
                border: "1px solid rgba(99, 102, 241, 0.4)",
                color: "#a5b4fc",
                marginBottom: "0.75rem",
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
            </div>
            <h3 style={{ fontSize: "1.1rem", color: "#a5b4fc" }}>Admin</h3>
            <p className="text-secondary text-sm mt-xs">Workbook imports, alumni management, and announcements</p>
          </Link>

          <Link href="/claim-profile" className="card flex flex-col items-center text-center" style={{ padding: "1.65rem 1rem" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "52px",
                height: "52px",
                borderRadius: "50%",
                background: "rgba(234, 88, 12, 0.18)",
                border: "1px solid rgba(249, 115, 22, 0.45)",
                color: "#fb923c",
                marginBottom: "0.75rem",
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z"></path>
                <path d="M6 12v5c3 3 9 3 12 0v-5"></path>
              </svg>
            </div>
            <h3 style={{ fontSize: "1.1rem", color: "#fb923c" }}>Alumni</h3>
            <p className="text-secondary text-sm mt-xs">Claim via SRN + DOB + OTP, post referrals &amp; mentor</p>
          </Link>

          <Link href="/analytics" className="card flex flex-col items-center text-center" style={{ padding: "1.65rem 1rem" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "52px",
                height: "52px",
                borderRadius: "50%",
                background: "rgba(56, 189, 248, 0.15)",
                border: "1px solid rgba(56, 189, 248, 0.4)",
                color: "#38bdf8",
                marginBottom: "0.75rem",
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="20" x2="18" y2="10"></line>
                <line x1="12" y1="20" x2="12" y2="4"></line>
                <line x1="6" y1="20" x2="6" y2="14"></line>
              </svg>
            </div>
            <h3 style={{ fontSize: "1.1rem", color: "#38bdf8" }}>Faculty &amp; Recruiters</h3>
            <p className="text-secondary text-sm mt-xs">Inspect cohort placement KPIs &amp; hiring partners</p>
          </Link>

          <Link href="/referrals" className="card flex flex-col items-center text-center" style={{ padding: "1.65rem 1rem" }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "52px",
                height: "52px",
                borderRadius: "50%",
                background: "rgba(245, 158, 11, 0.16)",
                border: "1px solid rgba(245, 158, 11, 0.4)",
                color: "#fbbf24",
                marginBottom: "0.75rem",
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
              </svg>
            </div>
            <h3 style={{ fontSize: "1.1rem", color: "#fbbf24" }}>Student</h3>
            <p className="text-secondary text-sm mt-xs">Find topic mentors &amp; apply to alumni job referrals</p>
          </Link>
        </div>
      </section>

      {/* RUAA Convention Spotlight */}
      <section className="container mb-lg">
        <div
          className="card grid grid-cols-2 gap-lg"
          style={{ padding: "2rem", alignItems: "center" }}
        >
          <div style={{ position: "relative", height: "280px", borderRadius: "8px", overflow: "hidden" }}>
            <Image
              src="/ruaa_meet.jpg"
              alt="REVA University Alumni Association Grand Alumni Meet"
              fill
              style={{ objectFit: "cover" }}
            />
          </div>

          <div>
            <span className="badge-reva-navy mb-xs" style={{ display: "inline-block" }}>
              ANNUAL CONVENTION &bull; RUAA
            </span>
            <h2 style={{ fontSize: "1.75rem", color: "#f8fafc", margin: "0.5rem 0" }}>
              REVA University Alumni Association (RUAA)
            </h2>
            <p className="text-secondary text-sm" style={{ lineHeight: 1.65, marginBottom: "1.25rem" }}>
              Under the chief patronship of Hon&apos;ble Chancellor Dr. P. Shyama Raju and Vice-Chancellor Dr. M. Dhanamjaya, RUAA unites graduates across the globe, organizing the Grand Alumni Meet, student scholarships, and global city chapters.
            </p>
            <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
              <Link href="/association" className="btn btn-outline" style={{ fontSize: "0.88rem" }}>
                About RUAA &amp; Committee
              </Link>
              <Link href="/achievers" className="btn btn-accent" style={{ fontSize: "0.88rem" }}>
                View Hall of Fame →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Announcements */}
      <section className="container py-lg">
        <div className="flex justify-between items-center mb-md">
          <h2>Latest University Updates</h2>
          <Link href="/announcements" className="text-sm font-semibold" style={{ color: "#fb923c" }}>
            View All →
          </Link>
        </div>

        {recentAnnouncements.length === 0 ? (
          <div className="card text-center text-secondary py-lg">
            No announcements available at this time.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-lg">
            {recentAnnouncements.map((announcement) => (
              <div key={announcement.id} className="card flex flex-col justify-between">
                <div>
                  <h3 className="mb-sm" style={{ fontSize: "1.15rem" }}>{announcement.title}</h3>
                  <p
                    className="text-secondary mb-md"
                    style={{
                      fontSize: "0.9rem",
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {announcement.content}
                  </p>
                </div>
                <Link
                  href={`/announcements/${announcement.id}`}
                  className="text-sm font-semibold"
                  style={{ color: "#fb923c" }}
                >
                  Read More →
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

import Link from "next/link";
import Image from "next/image";
import { getAnnouncements, getPlacementStats, Announcement, PlacementStats } from "@/lib/api";

export const instant = false;

export default async function Home() {
  let recentAnnouncements: Announcement[] = [];
  let stats: PlacementStats | null = null;

  try {
    const [annData, statsData] = await Promise.all([
      getAnnouncements(1, 3),
      getPlacementStats(),
    ]);
    recentAnnouncements = annData.items || [];
    stats = statsData;
  } catch (error) {
    console.error("Failed to load homepage data", error);
  }

  const registeredCount = stats?.total_alumni ?? 0;
  const recruitingCount = stats?.top_companies?.length ?? 0;
  const mentorsCount = stats?.mentors_count ?? 0;

  return (
    <div>
      {/* 1. Full-Bleed Dark Navy Architectural Hero */}
      <section className="container mb-lg" style={{ paddingTop: "0.75rem" }}>
        <div
          className="card"
          style={{
            padding: 0,
            overflow: "hidden",
            position: "relative",
            minHeight: "480px",
            borderRadius: "10px",
            border: "1px solid rgba(255, 255, 255, 0.12)",
            display: "flex",
            alignItems: "center",
          }}
        >
          <Image
            src="/reva_campus_main.jpg"
            alt="REVA University Rukmini Knowledge Park Campus"
            fill
            style={{ objectFit: "cover" }}
            priority
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(105deg, rgba(7, 13, 25, 0.96) 0%, rgba(7, 13, 25, 0.86) 55%, rgba(14, 23, 42, 0.65) 100%)",
            }}
          />

          <div style={{ position: "relative", zIndex: 2, padding: "3.5rem 2.5rem", maxWidth: "820px" }}>
            <div className="flex items-center gap-xs mb-md" style={{ flexWrap: "wrap" }}>
              <span className="badge-reva-navy">REVA UNIVERSITY &bull; EST. 2012</span>
              <span
                style={{
                  padding: "0.24rem 0.65rem",
                  borderRadius: "4px",
                  background: "rgba(245, 158, 11, 0.16)",
                  border: "1px solid rgba(245, 158, 11, 0.45)",
                  color: "#fbbf24",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                }}
              >
                NAAC A+ ACCREDITED
              </span>
              <span className="badge-mentor">35,000+ GLOBAL ALUMNI</span>
            </div>

            <h1 style={{ fontSize: "3.1rem", color: "#f8fafc", lineHeight: 1.14, marginBottom: "1rem" }}>
              Building Dreams. Designing Future.{" "}
              <span style={{ color: "#f37021" }}>Connected Forever.</span>
            </h1>

            <p style={{ color: "#cbd5e1", fontSize: "1.08rem", lineHeight: 1.65, maxWidth: "660px" }}>
              Official institutional network of REVA University Alumni Association (RUAA) at Rukmini Knowledge Park, Bengaluru. Explore verified cohorts, placement insights, topic mentors, and alumni referrals.
            </p>

            <div className="flex gap-sm mt-lg" style={{ flexWrap: "wrap" }}>
              <Link
                href="/alumni"
                className="btn btn-accent"
                style={{ padding: "0.85rem 1.75rem", fontSize: "0.96rem" }}
              >
                Explore Alumni Directory →
              </Link>
              <Link
                href="/analytics"
                className="btn btn-primary"
                style={{ padding: "0.85rem 1.65rem", fontSize: "0.96rem" }}
              >
                Placement Analytics
              </Link>
              <Link
                href="/claim-profile"
                className="btn btn-outline"
                style={{
                  padding: "0.85rem 1.65rem",
                  fontSize: "0.96rem",
                  background: "rgba(14, 23, 42, 0.72)",
                  backdropFilter: "blur(8px)",
                }}
              >
                Claim Profile via SRN
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live Institutional Impact Strip */}
      <section className="container mb-lg">
        <div
          className="grid gap-md"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))" }}
        >
          {[
            { value: "35,000+", label: "Alumni Worldwide", accent: "#f37021" },
            { value: "15,000+", label: "Campus Students", accent: "#f59e0b" },
            { value: "49+ / 28+", label: "UG & PG Programs", accent: "#38bdf8" },
            { value: String(registeredCount), label: "Registered Graduates (Live)", accent: "#f8fafc" },
            { value: String(recruitingCount), label: "Recruiting Companies (Live)", accent: "#fb923c" },
            { value: String(mentorsCount), label: "Active Mentors (Live)", accent: "#93c5fd" },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="card"
              style={{
                padding: "1.25rem",
                background: "#0e172a",
                border: "1px solid rgba(255, 255, 255, 0.08)",
              }}
            >
              <div style={{ fontSize: "1.75rem", fontWeight: 800, color: kpi.accent, lineHeight: 1.15 }}>
                {kpi.value}
              </div>
              <div className="text-xs font-semibold mt-xs" style={{ color: "#94a3b8" }}>
                {kpi.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Leadership Desk Section */}
      <section className="container mb-lg">
        <div className="mb-md">
          <span className="badge-reva-navy mb-xs">INSTITUTIONAL VISION</span>
          <h2 style={{ fontSize: "1.8rem", marginTop: "0.35rem" }}>From the Leadership Desk</h2>
        </div>

        <div className="grid grid-cols-2 gap-md">
          <div className="card" style={{ padding: "1.75rem", background: "#0e172a" }}>
            <div className="flex items-center justify-between mb-sm" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
              <div>
                <h3 style={{ fontSize: "1.2rem", color: "#f8fafc", margin: 0 }}>Dr. P. Shyama Raju</h3>
                <span className="text-xs font-semibold" style={{ color: "#f37021" }}>
                  Hon&apos;ble Chancellor, REVA University &bull; Chief Patron, RUAA
                </span>
              </div>
              <span className="badge-reva-navy">CHANCELLOR&apos;S DESK</span>
            </div>
            <p className="text-sm" style={{ color: "#cbd5e1", lineHeight: 1.7 }}>
              &ldquo;Our alumni are the true ambassadors of REVA University&apos;s commitment to academic rigor, ethical leadership, and social impact. Through RUAA and AlumniSphere, every graduate continues to shape the next generation of engineers, researchers, and nation-builders.&rdquo;
            </p>
          </div>

          <div className="card" style={{ padding: "1.75rem", background: "#0e172a" }}>
            <div className="flex items-center justify-between mb-sm" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
              <div>
                <h3 style={{ fontSize: "1.2rem", color: "#f8fafc", margin: 0 }}>Mr. Umesh S. Raju</h3>
                <span className="text-xs font-semibold" style={{ color: "#f59e0b" }}>
                  Pro Chancellor, REVA University &bull; Patron, RUAA
                </span>
              </div>
              <span className="badge-claimed">PRO CHANCELLOR&apos;S DESK</span>
            </div>
            <p className="text-sm" style={{ color: "#cbd5e1", lineHeight: 1.7 }}>
              &ldquo;Innovation thrives when classroom curiosity meets real-world industry mastery. This digital ecosystem strengthens lifelong bonds between our global alumni chapters, startups at REVA NEST, and students preparing for careers worldwide.&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* 4. REVA Ecosystem & Social Impact Bento Grid */}
      <section className="container mb-lg">
        <div className="mb-md">
          <span className="badge-mentor mb-xs">ALUMNI SERVICES &amp; IMPACT</span>
          <h2 style={{ fontSize: "1.8rem", marginTop: "0.35rem" }}>REVA Ecosystem &amp; Social Impact</h2>
        </div>

        <div className="grid grid-cols-2 gap-md">
          {/* Card 1: Alumni Assist */}
          <div className="card flex flex-col justify-between" style={{ padding: "1.75rem", background: "#0e172a" }}>
            <div>
              <span className="badge-reva-navy mb-xs">01 &bull; INSTITUTIONAL DESK</span>
              <h3 style={{ fontSize: "1.25rem", marginTop: "0.35rem", color: "#f8fafc" }}>Alumni Assist</h3>
              <p className="text-sm mt-xs" style={{ color: "#cbd5e1", lineHeight: 1.6 }}>
                Single-window administrative support for Official Academic Transcripts, Transfer Certificate (TC), Migration Certificate, WES attestation, and Campus Guest House Accommodation.
              </p>
            </div>
            <div className="mt-md pt-xs" style={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)" }}>
              <Link href="/services" className="text-sm font-semibold" style={{ color: "#f37021" }}>
                Request Certificates &amp; Guest Pass →
              </Link>
            </div>
          </div>

          {/* Card 2: Abroad Connect */}
          <div className="card flex flex-col justify-between" style={{ padding: "1.75rem", background: "#0e172a" }}>
            <div>
              <span className="badge-claimed mb-xs">02 &bull; GLOBAL CHAPTERS</span>
              <h3 style={{ fontSize: "1.25rem", marginTop: "0.35rem", color: "#f8fafc" }}>Abroad Connect</h3>
              <p className="text-sm mt-xs" style={{ color: "#cbd5e1", lineHeight: 1.6 }}>
                Higher Studies Referrals, international university SOP/LOR guidance, and active regional chapters across the US, UK, Germany, UAE, and Singapore.
              </p>
            </div>
            <div className="mt-md pt-xs" style={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)" }}>
              <Link href="/association" className="text-sm font-semibold" style={{ color: "#93c5fd" }}>
                Explore Global Chapters &amp; RUAA →
              </Link>
            </div>
          </div>

          {/* Card 3: Social & Student Impact */}
          <div className="card flex flex-col justify-between" style={{ padding: "1.75rem", background: "#0e172a" }}>
            <div>
              <span className="badge-mentor mb-xs">03 &bull; GIVING BACK</span>
              <h3 style={{ fontSize: "1.25rem", marginTop: "0.35rem", color: "#f8fafc" }}>Social &amp; Student Impact</h3>
              <p className="text-sm mt-xs" style={{ color: "#cbd5e1", lineHeight: 1.6 }}>
                Alumni Book Bank, Student Project Funding &amp; Best Project Awards, the prestigious RUAA Endowment Gold Medal, and Abhivriddhi community volunteering.
              </p>
            </div>
            <div className="mt-md pt-xs" style={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)" }}>
              <Link href="/mentorship" className="text-sm font-semibold" style={{ color: "#f37021" }}>
                Join Mentorship &amp; Abhivriddhi →
              </Link>
            </div>
          </div>

          {/* Card 4: REVA Innovation Ecosystem */}
          <div className="card flex flex-col justify-between" style={{ padding: "1.75rem", background: "#0e172a" }}>
            <div>
              <span className="badge-reva-navy mb-xs">04 &bull; UNIVERSITY PORTALS</span>
              <h3 style={{ fontSize: "1.25rem", marginTop: "0.35rem", color: "#f8fafc" }}>REVA Innovation Ecosystem</h3>
              <p className="text-sm mt-xs" style={{ color: "#cbd5e1", lineHeight: 1.6 }}>
                Direct gateways to university centers of excellence, startup incubation, corporate upskilling, and distance education.
              </p>
              <div className="flex gap-xs mt-sm" style={{ flexWrap: "wrap" }}>
                {[
                  { label: "REVA University", href: "https://www.reva.edu.in" },
                  { label: "REVA NEST", href: "https://www.revanest.com" },
                  { label: "RACE", href: "https://race.reva.edu.in" },
                  { label: "REVA Online", href: "https://revaonline.in" },
                ].map((eco) => (
                  <a
                    key={eco.label}
                    href={eco.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tag"
                    style={{ color: "#fbbf24", borderColor: "rgba(245, 158, 11, 0.35)" }}
                  >
                    {eco.label} ↗
                  </a>
                ))}
              </div>
            </div>
            <div className="mt-md pt-xs" style={{ borderTop: "1px solid rgba(255, 255, 255, 0.08)" }}>
              <Link href="/referrals" className="text-sm font-semibold" style={{ color: "#fbbf24" }}>
                Explore Hiring &amp; Referrals Board →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Alumni Conversations & Campus Events Preview */}
      <section className="container mb-lg">
        <div className="grid grid-cols-2 gap-lg">
          {/* Alumni Conversations */}
          <div>
            <div className="flex justify-between items-center mb-md">
              <div>
                <span className="badge-claimed mb-xs">ALUMNI CONVERSATIONS</span>
                <h2 style={{ fontSize: "1.5rem", marginTop: "0.25rem" }}>Voices from Our Graduates</h2>
              </div>
              <Link href="/achievers" className="text-sm font-semibold" style={{ color: "#93c5fd" }}>
                Hall of Fame →
              </Link>
            </div>

            <div className="flex flex-col gap-md">
              <div className="card" style={{ padding: "1.4rem", background: "#0e172a" }}>
                <p className="text-sm" style={{ color: "#cbd5e1", lineHeight: 1.6 }}>
                  &ldquo;My years at Rukmini Knowledge Park and guidance from REVA faculty shaped how I architect distributed cloud systems today. Mentoring juniors through AlumniSphere is deeply fulfilling.&rdquo;
                </p>
                <div className="mt-sm text-xs font-semibold" style={{ color: "#f37021" }}>
                  School of Computing &bull; Cloud Infrastructure Graduate
                </div>
              </div>

              <div className="card" style={{ padding: "1.4rem", background: "#0e172a" }}>
                <p className="text-sm" style={{ color: "#cbd5e1", lineHeight: 1.6 }}>
                  &ldquo;RUAA chapters and peer referrals create a real career bridge between graduating cohorts and global engineering teams.&rdquo;
                </p>
                <div className="mt-sm text-xs font-semibold" style={{ color: "#fbbf24" }}>
                  REVA AI&amp;DS &amp; Engineering Alumni Cohort
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Campus Events & Updates */}
          <div>
            <div className="flex justify-between items-center mb-md">
              <div>
                <span className="badge-mentor mb-xs">EVENTS &amp; BULLETINS</span>
                <h2 style={{ fontSize: "1.5rem", marginTop: "0.25rem" }}>Campus Talks &amp; Reunions</h2>
              </div>
              <Link href="/announcements" className="text-sm font-semibold" style={{ color: "#f37021" }}>
                All Updates →
              </Link>
            </div>

            <div className="card mb-md" style={{ padding: 0, overflow: "hidden", background: "#0e172a" }}>
              <div style={{ position: "relative", height: "165px", width: "100%" }}>
                <Image
                  src="/ruaa_meet.jpg"
                  alt="REVA University Alumni Association Grand Alumni Meet"
                  fill
                  style={{ objectFit: "cover" }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "linear-gradient(to top, rgba(7, 13, 25, 0.94) 0%, transparent 100%)",
                    padding: "1rem 1.25rem",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                  }}
                >
                  <div className="text-xs font-semibold" style={{ color: "#f37021" }}>
                    RUAA FLAGSHIP CONVENTION
                  </div>
                  <div style={{ fontWeight: 700, color: "#ffffff", fontSize: "1.05rem" }}>
                    Grand Alumni Meet &amp; Homecoming
                  </div>
                </div>
              </div>
            </div>

            {recentAnnouncements.length > 0 ? (
              <div className="flex flex-col gap-sm">
                {recentAnnouncements.map((ann) => (
                  <Link
                    key={ann.id}
                    href={`/announcements/${ann.id}`}
                    className="card"
                    style={{ padding: "1rem 1.25rem", background: "#0e172a", display: "block" }}
                  >
                    <div className="flex justify-between items-center gap-sm">
                      <span className="font-semibold text-sm" style={{ color: "#f8fafc" }}>
                        {ann.title}
                      </span>
                      <span className="text-xs" style={{ color: "#f37021", whiteSpace: "nowrap" }}>
                        Read →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="card text-sm text-secondary" style={{ padding: "1rem 1.25rem" }}>
                Explore upcoming RUAA alumni talks and chapter reunions on the Announcements page.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

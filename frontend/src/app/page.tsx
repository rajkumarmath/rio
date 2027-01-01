import type { Metadata } from "next";
import Link from "next/link";
import { getPortalData, getPlacementStats, PlacementStats, PortalData } from "@/lib/api";

export const instant = false;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  description:
    "Official alumni network of REVA University, Bengaluru. Discover verified graduates, placement analytics, alumni mentorship, and active career referrals.",
};

interface LeaderItem {
  name: string;
  designation: string;
  role_tag: string;
  message: string;
}

interface ServiceEntry {
  title: string;
  description: string;
}

interface ServiceGroup {
  title: string;
  subtitle: string;
  items: ServiceEntry[];
}

interface EcosystemLink {
  label: string;
  description: string;
  url: string;
}

export default async function HomePage() {
  let portal: PortalData | null = null;
  let stats: PlacementStats | null = null;

  const [portalRes, statsRes] = await Promise.allSettled([
    getPortalData(),
    getPlacementStats(),
  ]);

  if (portalRes.status === "fulfilled") portal = portalRes.value;
  if (statsRes.status === "fulfilled") stats = statsRes.value;

  const hero = (portal?.sections?.hero?.content_json ?? {}) as Record<string, string>;
  const about = (portal?.sections?.about_reva?.content_json ?? {}) as Record<string, string>;
  const leadership = (portal?.sections?.leadership?.content_json ?? {}) as { leaders?: LeaderItem[] };
  const services = (portal?.sections?.services?.content_json ?? {}) as {
    abroad_connect?: ServiceGroup;
    alumni_assist?: ServiceGroup;
    social_activity?: ServiceGroup;
    ecosystem_links?: EcosystemLink[];
  };

  const events = portal?.events ?? [];
  const conversations = portal?.conversations ?? [];

  const headline = hero.headline || "Building Dreams. Designing Future. Connected Forever.";
  const subheadline =
    hero.subheadline ||
    "The official institutional portal of the REVA University Alumni Association (RUAA), Rukmini Knowledge Park, Bengaluru. Discover verified graduate cohorts, placement analytics, mentorship, and career referrals.";
  const bannerImage = hero.banner_image || "/reva_campus_main.jpg";

  const leaders = leadership.leaders || [
    {
      name: "Dr. P. Shyama Raju",
      designation: "Chancellor, REVA University",
      role_tag: "Chief Patron, RUAA",
      message:
        "Our alumni carry the values of REVA University into global research laboratories, technology enterprises, and civic leadership. We warmly welcome every graduate to mentor students, post career opportunities, and celebrate alma mater milestones together at Rukmini Knowledge Park.",
    },
    {
      name: "Mr. Umesh S. Raju",
      designation: "Pro Chancellor, REVA University",
      role_tag: "Patron, RUAA",
      message:
        "Sustained excellence comes from bridging classroom learning with real-world industry innovation. By strengthening our global REVA alumni network, we empower current cohorts with technical mentorship, startup incubation at REVA NEST, and international collaborations.",
    },
  ];

  const ecosystemLinks = services.ecosystem_links || [
    { label: "REVA University", description: "Official University Portal", url: "https://www.reva.edu.in" },
    { label: "REVA NEST", description: "Technology Business Incubator", url: "https://www.revanest.com" },
    { label: "RACE", description: "REVA Academy for Corporate Excellence", url: "https://race.reva.edu.in" },
  ];

  return (
    <div style={{ background: "#ffffff", color: "#1e293b" }}>
      {/* 1. Architectural Hero Banner */}
      <section
        style={{
          position: "relative",
          minHeight: "520px",
          display: "flex",
          alignItems: "center",
          backgroundImage: `linear-gradient(100deg, rgba(17, 24, 39, 0.92) 0%, rgba(17, 24, 39, 0.78) 55%, rgba(17, 24, 39, 0.55) 100%), url('${bannerImage}')`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          borderBottom: "4px solid #e85d04",
        }}
      >
        <div className="container" style={{ padding: "64px 24px", position: "relative", zIndex: 2 }}>
          <div style={{ maxWidth: "760px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "22px" }}>
              <span
                style={{
                  padding: "5px 12px",
                  borderRadius: "4px",
                  background: "#e85d04",
                  color: "#ffffff",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                }}
              >
                {hero.badge_primary || "REVA UNIVERSITY • ACT 2012"}
              </span>
              <span
                style={{
                  padding: "5px 12px",
                  borderRadius: "4px",
                  background: "rgba(217, 119, 6, 0.22)",
                  border: "1px solid rgba(245, 158, 11, 0.55)",
                  color: "#fcd34d",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                }}
              >
                {hero.badge_secondary || "NAAC A+ ACCREDITED"}
              </span>
              <span
                style={{
                  padding: "5px 12px",
                  borderRadius: "4px",
                  background: "rgba(255, 255, 255, 0.12)",
                  border: "1px solid rgba(255, 255, 255, 0.25)",
                  color: "#f8fafc",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                {hero.badge_tertiary || "35,000+ GLOBAL ALUMNI"}
              </span>
            </div>

            <h1
              style={{
                fontFamily: "var(--font-serif)",
                fontSize: "clamp(2.1rem, 4.5vw, 3.35rem)",
                fontWeight: 700,
                lineHeight: 1.12,
                color: "#ffffff",
                marginBottom: "18px",
                letterSpacing: "-0.02em",
              }}
            >
              {headline}
            </h1>

            <p
              style={{
                fontSize: "1.06rem",
                lineHeight: 1.65,
                color: "#e2e8f0",
                marginBottom: "30px",
                maxWidth: "660px",
              }}
            >
              {subheadline}
            </p>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "14px" }}>
              <Link href="/alumni" className="btn btn-accent" style={{ padding: "12px 24px", fontSize: "0.95rem" }}>
                Explore Alumni Directory
              </Link>
              <Link
                href="/claim-profile"
                className="btn"
                style={{
                  padding: "12px 24px",
                  fontSize: "0.95rem",
                  background: "#ffffff",
                  color: "#1e293b",
                  border: "1px solid #ffffff",
                  fontWeight: 600,
                }}
              >
                Claim Profile via SRN
              </Link>
              <Link
                href="/analytics"
                className="btn"
                style={{
                  padding: "12px 22px",
                  fontSize: "0.95rem",
                  background: "transparent",
                  color: "#ffffff",
                  border: "1px solid rgba(255,255,255,0.4)",
                  fontWeight: 600,
                }}
              >
                Placement Analytics
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Institutional Scale & Live Cohort Strip */}
      <section style={{ background: "#f8f9fa", borderBottom: "1px solid #e5e7eb", padding: "32px 0" }}>
        <div className="container">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "16px",
            }}
          >
            <div className="card" style={{ padding: "20px", borderTop: "3px solid #e85d04" }}>
              <div style={{ fontSize: "1.65rem", fontWeight: 700, color: "#1e293b", fontFamily: "var(--font-serif)" }}>
                {about.alumni_count || "35,000+"}
              </div>
              <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#475569", marginTop: "4px" }}>
                Global Alumni Network
              </div>
            </div>

            <div className="card" style={{ padding: "20px", borderTop: "3px solid #1e293b" }}>
              <div style={{ fontSize: "1.65rem", fontWeight: 700, color: "#1e293b", fontFamily: "var(--font-serif)" }}>
                {about.students_count || "15,000+"}
              </div>
              <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#475569", marginTop: "4px" }}>
                Active Scholars on Campus
              </div>
            </div>

            <div className="card" style={{ padding: "20px", borderTop: "3px solid #d97706" }}>
              <div style={{ fontSize: "1.65rem", fontWeight: 700, color: "#1e293b", fontFamily: "var(--font-serif)" }}>
                {stats ? stats.total_alumni : "2026 Cohort"}
              </div>
              <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#475569", marginTop: "4px" }}>
                {stats ? "Verified Directory Profiles" : "School of Engineering"}
              </div>
            </div>

            <div className="card" style={{ padding: "20px", borderTop: "3px solid #e85d04" }}>
              <div style={{ fontSize: "1.65rem", fontWeight: 700, color: "#e85d04", fontFamily: "var(--font-serif)" }}>
                {stats ? `${stats.placement_percentage}%` : "NAAC A+"}
              </div>
              <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "#475569", marginTop: "4px" }}>
                {stats ? `${stats.total_placed} Placed • ${stats.top_companies?.length || 0} Recruiters` : "Accredited Institution"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. About REVA & Leadership Desk */}
      <section style={{ padding: "64px 0", background: "#ffffff" }}>
        <div className="container">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: "40px",
              alignItems: "start",
            }}
          >
            <div>
              <span
                style={{
                  color: "#e85d04",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                }}
              >
                Rukmini Knowledge Park • Bengaluru
              </span>
              <h2
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "2rem",
                  fontWeight: 700,
                  color: "#1e293b",
                  marginTop: "6px",
                  marginBottom: "16px",
                }}
              >
                REVA University Alumni Association
              </h2>
              <p style={{ color: "#475569", lineHeight: 1.75, fontSize: "0.98rem", marginBottom: "16px" }}>
                {about.university_overview ||
                  "Established under the REVA University Act 2012, REVA University is recognized by UGC, approved by AICTE, and accredited with NAAC A+. Operating on CBCS and CAGP frameworks across a 45-acre campus in Yelahanka, Bengaluru."}
              </p>
              <p style={{ color: "#475569", lineHeight: 1.75, fontSize: "0.98rem", marginBottom: "24px" }}>
                {about.alumni_community_overview ||
                  "RUAA connects over 35,000 graduates globally with current students for mentorship, referrals, academic services, and institutional impact."}
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                  padding: "16px",
                  background: "#f8f9fa",
                  border: "1px solid #e5e7eb",
                  borderRadius: "8px",
                  marginBottom: "24px",
                }}
              >
                <div>
                  <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>UNDERGRADUATE</div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#1e293b" }}>
                    {about.ug_programs || "49 Full-Time UG Programs"}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "0.75rem", color: "#64748b", fontWeight: 600 }}>POSTGRADUATE</div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#1e293b" }}>
                    {about.pg_programs || "28 Full-Time & 2 Part-Time PG"}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <Link href="/about" className="btn btn-primary">
                  Read About REVA & RUAA
                </Link>
                <Link href="/contact" className="btn btn-outline">
                  University Contacts
                </Link>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div style={{ borderLeft: "4px solid #e85d04", paddingLeft: "14px", marginBottom: "4px" }}>
                <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.35rem", fontWeight: 700, color: "#1e293b" }}>
                  From the Leadership Desk
                </h3>
                <p style={{ fontSize: "0.86rem", color: "#64748b" }}>
                  Institutional leadership vision for the global REVA alumni fraternity
                </p>
              </div>

              {leaders.map((leader, idx) => (
                <div
                  key={idx}
                  className="card"
                  style={{
                    padding: "22px",
                    background: "#ffffff",
                    borderLeft: idx === 0 ? "4px solid #e85d04" : "4px solid #d97706",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "10px", flexWrap: "wrap" }}>
                    <div>
                      <h4 style={{ fontSize: "1.08rem", fontWeight: 700, color: "#1e293b" }}>{leader.name}</h4>
                      <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "#e85d04" }}>{leader.designation}</div>
                    </div>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        padding: "3px 8px",
                        borderRadius: "4px",
                        background: "#fff7ed",
                        color: "#c2410c",
                        border: "1px solid #fed7aa",
                      }}
                    >
                      {leader.role_tag}
                    </span>
                  </div>
                  <p style={{ fontSize: "0.9rem", color: "#475569", lineHeight: 1.65 }}>
                    &ldquo;{leader.message}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Official Alumni Services & REVA Ecosystem Grid */}
      <section style={{ padding: "64px 0", background: "#f8f9fa", borderTop: "1px solid #e5e7eb", borderBottom: "1px solid #e5e7eb" }}>
        <div className="container">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "16px", marginBottom: "32px" }}>
            <div>
              <span style={{ color: "#e85d04", fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Institutional Services
              </span>
              <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.9rem", fontWeight: 700, color: "#1e293b", marginTop: "4px" }}>
                Alumni Services & Social Initiatives
              </h2>
            </div>
            <Link href="/services" className="btn btn-outline" style={{ fontSize: "0.88rem" }}>
              View All Alumni Services
            </Link>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "20px", marginBottom: "32px" }}>
            {[
              { group: services.alumni_assist, accent: "#e85d04", fallbackTitle: "Alumni Assist" },
              { group: services.abroad_connect, accent: "#1e293b", fallbackTitle: "Abroad Connect" },
              { group: services.social_activity, accent: "#d97706", fallbackTitle: "Social Activity & Giving Back" },
            ].map((block, index) => (
              <div key={index} className="card" style={{ padding: "24px", borderTop: `3px solid ${block.accent}` }}>
                <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.25rem", fontWeight: 700, color: "#1e293b", marginBottom: "4px" }}>
                  {block.group?.title || block.fallbackTitle}
                </h3>
                <p style={{ fontSize: "0.84rem", color: "#64748b", marginBottom: "16px" }}>
                  {block.group?.subtitle || "Official REVA University Alumni Office"}
                </p>
                <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: "12px" }}>
                  {(block.group?.items || []).slice(0, 4).map((item, i) => (
                    <li key={i} style={{ borderBottom: "1px solid #f1f5f9", paddingBottom: "10px" }}>
                      <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "#1e293b" }}>{item.title}</div>
                      <div style={{ fontSize: "0.82rem", color: "#64748b", lineHeight: 1.45, marginTop: "2px" }}>
                        {item.description}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* REVA Ecosystem Direct Links */}
          <div className="card" style={{ padding: "24px", background: "#ffffff" }}>
            <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#e85d04", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "14px" }}>
              Direct Me To — REVA Innovation & Learning Ecosystem
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
              {ecosystemLinks.map((eco, idx) => (
                <a
                  key={idx}
                  href={eco.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "block",
                    padding: "14px 16px",
                    borderRadius: "8px",
                    border: "1px solid #e5e7eb",
                    background: "#f8f9fa",
                    color: "#1e293b",
                    textDecoration: "none",
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#1e293b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>{eco.label}</span>
                    <span style={{ color: "#e85d04", fontSize: "0.85rem" }}>&rarr;</span>
                  </div>
                  <div style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "3px" }}>{eco.description}</div>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Campus Events & Alumni Conversations */}
      <section style={{ padding: "64px 0", background: "#ffffff" }}>
        <div className="container">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "36px" }}>
            {/* Events Column */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                <div>
                  <span style={{ color: "#e85d04", fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                    RUAA Calendar
                  </span>
                  <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.65rem", fontWeight: 700, color: "#1e293b", marginTop: "2px" }}>
                    Campus Events & Reports
                  </h2>
                </div>
                <Link href="/announcements" style={{ fontSize: "0.86rem", fontWeight: 600, color: "#e85d04" }}>
                  All Updates &rarr;
                </Link>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {events.length > 0 ? (
                  events.slice(0, 4).map((ev) => (
                    <div key={ev.id} className="card" style={{ padding: "18px 20px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                        <span
                          style={{
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            padding: "2px 8px",
                            borderRadius: "4px",
                            background: "#fff7ed",
                            color: "#c2410c",
                            border: "1px solid #fed7aa",
                          }}
                        >
                          {ev.category}
                        </span>
                        <span style={{ fontSize: "0.8rem", color: "#64748b", fontWeight: 500 }}>{ev.event_date}</span>
                      </div>
                      <h3 style={{ fontSize: "1.02rem", fontWeight: 700, color: "#1e293b", marginBottom: "6px" }}>{ev.title}</h3>
                      <p style={{ fontSize: "0.88rem", color: "#475569", lineHeight: 1.55 }}>{ev.summary}</p>
                    </div>
                  ))
                ) : (
                  <div className="card" style={{ padding: "24px", color: "#64748b", fontSize: "0.9rem" }}>
                    Upcoming alumni events and campus induction reports will appear here.
                  </div>
                )}
              </div>
            </div>

            {/* Alumni Conversations Column */}
            <div>
              <div style={{ marginBottom: "20px" }}>
                <span style={{ color: "#d97706", fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  Voices of REVA
                </span>
                <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.65rem", fontWeight: 700, color: "#1e293b", marginTop: "2px" }}>
                  Alumni Conversations
                </h2>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {conversations.length > 0 ? (
                  conversations.slice(0, 4).map((conv) => (
                    <div
                      key={conv.id}
                      className="card"
                      style={{ padding: "20px", background: "#f8f9fa", borderLeft: "3px solid #d97706" }}
                    >
                      <p style={{ fontSize: "0.92rem", color: "#334155", lineHeight: 1.65, marginBottom: "12px" }}>
                        &ldquo;{conv.quote}&rdquo;
                      </p>
                      <div style={{ fontSize: "0.92rem", fontWeight: 700, color: "#1e293b" }}>{conv.author_name}</div>
                      <div style={{ fontSize: "0.8rem", color: "#64748b" }}>{conv.batch_and_degree}</div>
                    </div>
                  ))
                ) : (
                  <div className="card" style={{ padding: "24px", color: "#64748b", fontSize: "0.9rem" }}>
                    Graduate reflections and alumni testimonials are published here.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick Engagement Strip */}
          <div
            style={{
              marginTop: "48px",
              padding: "28px 32px",
              borderRadius: "8px",
              background: "#1e293b",
              color: "#ffffff",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
              borderBottom: "4px solid #e85d04",
            }}
          >
            <div>
              <h3 style={{ fontFamily: "var(--font-serif)", fontSize: "1.35rem", fontWeight: 700, color: "#ffffff", marginBottom: "4px" }}>
                Connect with Mentors & Career Referrals
              </h3>
              <p style={{ fontSize: "0.9rem", color: "#cbd5e1" }}>
                Browse graduates mentoring on AI/ML, Cloud, and Placements, or explore verified job openings.
              </p>
            </div>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <Link href="/mentorship" className="btn btn-accent">
                Find a Mentor
              </Link>
              <Link
                href="/referrals"
                className="btn"
                style={{ background: "#ffffff", color: "#1e293b", border: "1px solid #ffffff", fontWeight: 600 }}
              >
                Job & Referral Board
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

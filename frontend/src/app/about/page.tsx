import type { Metadata } from "next";
import Link from "next/link";
import { getPortalData, PortalData } from "@/lib/api";

export const instant = false;

export const metadata: Metadata = {
  title: "About REVA University & Alumni Association",
  description:
    "Explore REVA University (Act 2012), NAAC A+ accreditation, CBCS academic framework, and the official REVA University Alumni Association (RUAA) in Bengaluru.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About REVA University & Alumni Association | REVA AlumniSphere",
    description:
      "Explore REVA University (Act 2012), NAAC A+ accreditation, CBCS academic framework, and the official REVA University Alumni Association (RUAA) in Bengaluru.",
    url: "https://revagrads.vercel.app/about",
    siteName: "REVA AlumniSphere",
    type: "website",
  },
};

interface LeaderItem {
  name: string;
  designation: string;
  role_tag: string;
  message: string;
}

export default async function AboutPage() {
  let portal: PortalData | null = null;
  try {
    portal = await getPortalData();
  } catch {
    portal = null;
  }

  const about = (portal?.sections?.about_reva?.content_json ?? {}) as Record<string, string>;
  const leadership = (portal?.sections?.leadership?.content_json ?? {}) as { leaders?: LeaderItem[] };

  const leaders = leadership.leaders || [
    {
      name: "Dr. P. Shyama Raju",
      designation: "Chancellor, REVA University",
      role_tag: "Chief Patron, RUAA",
      message:
        "Our alumni carry the values of REVA University into global research laboratories, technology enterprises, and civic leadership. We warmly welcome every graduate to mentor students and celebrate alma mater milestones together.",
    },
    {
      name: "Mr. Umesh S. Raju",
      designation: "Pro Chancellor, REVA University",
      role_tag: "Patron, RUAA",
      message:
        "Sustained excellence comes from bridging classroom learning with real-world industry innovation. By strengthening our global REVA alumni network, we empower current cohorts with technical mentorship and entrepreneurship.",
    },
  ];

  return (
    <div style={{ background: "#ffffff", minHeight: "85vh" }}>
      {/* Institutional Banner */}
      <section
        style={{
          background: "#1e293b",
          color: "#ffffff",
          padding: "52px 0",
          borderBottom: "4px solid #e85d04",
        }}
      >
        <div className="container">
          <span
            style={{
              color: "#f97316",
              fontSize: "0.78rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            {about.established_act || "REVA University Act 2012"}
          </span>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(1.9rem, 3.5vw, 2.75rem)",
              fontWeight: 700,
              color: "#ffffff",
              marginTop: "6px",
              marginBottom: "12px",
            }}
          >
            About REVA University & Alumni Community
          </h1>
          <p style={{ color: "#cbd5e1", maxWidth: "740px", fontSize: "1rem", lineHeight: 1.65 }}>
            {about.recognitions || "UGC Recognized, AICTE Approved & NAAC A+ Accredited"} —{" "}
            {about.campus_address || "Rukmini Knowledge Park, Kattigenahalli, Yelahanka, Bengaluru - 560064"}.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section style={{ padding: "56px 0", background: "#f8f9fa" }}>
        <div className="container" style={{ display: "grid", gap: "32px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "16px",
            }}
          >
            <div className="card" style={{ padding: "20px", borderTop: "3px solid #e85d04" }}>
              <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "#1e293b", fontFamily: "var(--font-serif)" }}>
                {about.students_count || "15,000+"}
              </div>
              <div style={{ fontSize: "0.84rem", color: "#64748b", marginTop: "4px" }}>Students on Campus</div>
            </div>
            <div className="card" style={{ padding: "20px", borderTop: "3px solid #1e293b" }}>
              <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "#1e293b", fontFamily: "var(--font-serif)" }}>
                {about.alumni_count || "35,000+"}
              </div>
              <div style={{ fontSize: "0.84rem", color: "#64748b", marginTop: "4px" }}>Global Alumni Fraternity</div>
            </div>
            <div className="card" style={{ padding: "20px", borderTop: "3px solid #d97706" }}>
              <div style={{ fontSize: "1.15rem", fontWeight: 700, color: "#1e293b", fontFamily: "var(--font-serif)" }}>
                {about.ug_programs || "49 Full-Time UG Programs"}
              </div>
              <div style={{ fontSize: "0.84rem", color: "#64748b", marginTop: "4px" }}>
                {about.pg_programs || "28 Full-Time & 2 Part-Time PG"}
              </div>
            </div>
            <div className="card" style={{ padding: "20px", borderTop: "3px solid #e85d04" }}>
              <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "#e85d04", fontFamily: "var(--font-serif)" }}>
                CBCS & CAGP
              </div>
              <div style={{ fontSize: "0.84rem", color: "#64748b", marginTop: "4px" }}>
                Outcome-Based Curriculum Framework
              </div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "24px" }}>
            <div className="card" style={{ padding: "28px" }}>
              <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.45rem", fontWeight: 700, color: "#1e293b", marginBottom: "12px" }}>
                About REVA University
              </h2>
              <p style={{ color: "#475569", lineHeight: 1.75, fontSize: "0.96rem", marginBottom: "14px" }}>
                {about.university_overview ||
                  "Established under the Government of Karnataka Act No. 13 of 2013 (REVA University Act 2012), REVA University is recognized by the UGC, approved by AICTE, and accredited with NAAC A+."}
              </p>
              <div style={{ padding: "12px 14px", background: "#f8f9fa", borderRadius: "6px", border: "1px solid #e5e7eb", fontSize: "0.86rem", color: "#334155" }}>
                <strong>Academic Structure:</strong>{" "}
                {about.framework || "Choice Based Credit System (CBCS) and Continuous Assessment & Grading Pattern (CAGP)"}
              </div>
            </div>

            <div className="card" style={{ padding: "28px" }}>
              <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.45rem", fontWeight: 700, color: "#1e293b", marginBottom: "12px" }}>
                About REVA Alumni Community (RUAA)
              </h2>
              <p style={{ color: "#475569", lineHeight: 1.75, fontSize: "0.96rem", marginBottom: "18px" }}>
                {about.alumni_community_overview ||
                  "The REVA University Alumni Association (RUAA) serves as the lifelong institutional bridge connecting over 35,000 graduates with current scholars, faculty mentors, and global recruiters."}
              </p>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <Link href="/alumni" className="btn btn-accent">
                  Browse Alumni Directory
                </Link>
                <Link href="/services" className="btn btn-outline">
                  Explore Alumni Services
                </Link>
              </div>
            </div>
          </div>

          {/* Leadership Section */}
          <div>
            <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.65rem", fontWeight: 700, color: "#1e293b", marginBottom: "18px" }}>
              Leadership Messages
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
              {leaders.map((leader, idx) => (
                <div key={idx} className="card" style={{ padding: "26px", borderTop: "4px solid #e85d04" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", marginBottom: "12px" }}>
                    <div>
                      <h3 style={{ fontSize: "1.15rem", fontWeight: 700, color: "#1e293b" }}>{leader.name}</h3>
                      <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "#e85d04" }}>{leader.designation}</div>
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
                  <p style={{ color: "#475569", lineHeight: 1.7, fontSize: "0.93rem" }}>&ldquo;{leader.message}&rdquo;</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

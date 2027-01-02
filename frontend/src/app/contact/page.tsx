import type { Metadata } from "next";
import { getPortalData, PortalData } from "@/lib/api";
import ContactFormClient from "./ContactFormClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Contact REVA University & Officials Directory",
  description:
    "Contact REVA University at Rukmini Knowledge Park, Yelahanka, Bengaluru, view official university department contacts, and submit your alumni helpdesk query.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact REVA University & Officials Directory | REVA AlumniSphere",
    description:
      "Contact REVA University at Rukmini Knowledge Park, Yelahanka, Bengaluru, view official university department contacts, and submit your alumni helpdesk query.",
    url: "https://revagrads.vercel.app/contact",
    siteName: "REVA AlumniSphere",
    type: "website",
  },
};

interface OfficialRow {
  name: string;
  designation: string;
  email: string;
  phone: string;
}

export default async function ContactPage() {
  let portal: PortalData | null = null;
  try {
    portal = await getPortalData();
  } catch {
    portal = null;
  }

  const dir = (portal?.sections?.contact_directory?.content_json ?? {}) as {
    campus_name?: string;
    address?: string;
    phone?: string;
    emails?: string[];
    officials?: OfficialRow[];
  };

  const officials = dir.officials || [
    { name: "Dr. P. Shyama Raju", designation: "Chancellor", email: "chancellor@reva.edu.in", phone: "080-46966966" },
    { name: "Dr. N. Ramesh", designation: "Vice-Chancellor (I/C)", email: "vc@reva.edu.in", phone: "080-46966966" },
    { name: "Dr. Narayanaswamy K. S.", designation: "Registrar (I/C)", email: "registrar@reva.edu.in", phone: "080-46966966" },
    { name: "Dr. Beena", designation: "Controller of Examinations", email: "coe@reva.edu.in", phone: "080-46966966" },
    { name: "Dr. N. Ramesh", designation: "Dean – Training, Placement & Planning", email: "placement@reva.edu.in", phone: "080-46966966" },
    { name: "Dr. Shinu Abhi", designation: "Director – Corporate Programs", email: "shinuabhi@reva.edu.in", phone: "080-46966966" },
    { name: "Mr. Neelakanta H. S.", designation: "Deputy Registrar", email: "neelakanta.hs@reva.edu.in", phone: "080-46966966" },
    { name: "Dr. Y. Ramalinga Reddy", designation: "Director, Admin", email: "ramalingareddy@reva.edu.in", phone: "080-46966260" },
  ];

  return (
    <div style={{ background: "#f8f9fa", minHeight: "85vh" }}>
      <section style={{ background: "#1e293b", color: "#ffffff", padding: "52px 0", borderBottom: "4px solid #e85d04" }}>
        <div className="container">
          <span style={{ color: "#f97316", fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            Reach Campus
          </span>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(1.9rem, 3.5vw, 2.75rem)",
              fontWeight: 700,
              color: "#ffffff",
              marginTop: "6px",
              marginBottom: "10px",
            }}
          >
            University Contacts & Alumni Desk
          </h1>
          <p style={{ color: "#cbd5e1", maxWidth: "720px", fontSize: "0.98rem", lineHeight: 1.6 }}>
            {dir.campus_name || "REVA University — Rukmini Knowledge Park"} •{" "}
            {dir.address || "Kattigenahalli, Yelahanka, Bangalore 560064"}
          </p>
        </div>
      </section>

      <section style={{ padding: "48px 0" }}>
        <div className="container" style={{ display: "grid", gap: "32px" }}>
          {/* Reach Campus + Inquiry Form */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: "24px", alignItems: "start" }}>
            <div className="card" style={{ padding: "28px", borderTop: "4px solid #e85d04" }}>
              <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.45rem", fontWeight: 700, color: "#1e293b", marginBottom: "16px" }}>
                Reach REVA Campus
              </h2>
              <div style={{ display: "grid", gap: "14px", fontSize: "0.93rem", color: "#475569" }}>
                <div>
                  <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Campus Address</div>
                  <div style={{ color: "#1e293b", fontWeight: 600, marginTop: "2px" }}>
                    {dir.campus_name || "REVA University — Rukmini Knowledge Park"}
                  </div>
                  <div>{dir.address || "Kattigenahalli, Yelahanka, Bangalore 560064"}</div>
                </div>

                <div>
                  <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Helpline & Board</div>
                  <div style={{ color: "#1e293b", fontWeight: 600, marginTop: "2px" }}>
                    {dir.phone || "+91-90211 90211 / 080-46966966"}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Alumni & Portal Emails</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginTop: "4px" }}>
                    {(dir.emails || ["alumni@reva.edu.in", "support@reva.edu.in"]).map((em) => (
                      <a key={em} href={`mailto:${em}`} style={{ color: "#e85d04", fontWeight: 600 }}>
                        {em}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <ContactFormClient />
          </div>

          {/* Important University Contacts Table */}
          <div className="card" style={{ overflow: "hidden" }}>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid #e5e7eb", background: "#ffffff" }}>
              <h2 style={{ fontFamily: "var(--font-serif)", fontSize: "1.45rem", fontWeight: 700, color: "#1e293b" }}>
                Important University Contacts
              </h2>
              <p style={{ fontSize: "0.86rem", color: "#64748b", marginTop: "2px" }}>
                Official leadership, examination, registrar, and placement contacts at REVA University
              </p>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "#f8f9fa", borderBottom: "1px solid #e5e7eb" }}>
                    <th style={{ padding: "12px 20px", fontSize: "0.78rem", textTransform: "uppercase", color: "#475569", fontWeight: 700 }}>
                      Official Name
                    </th>
                    <th style={{ padding: "12px 20px", fontSize: "0.78rem", textTransform: "uppercase", color: "#475569", fontWeight: 700 }}>
                      Designation
                    </th>
                    <th style={{ padding: "12px 20px", fontSize: "0.78rem", textTransform: "uppercase", color: "#475569", fontWeight: 700 }}>
                      Email
                    </th>
                    <th style={{ padding: "12px 20px", fontSize: "0.78rem", textTransform: "uppercase", color: "#475569", fontWeight: 700 }}>
                      Phone
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {officials.map((off, idx) => (
                    <tr key={idx} style={{ borderBottom: "1px solid #f1f5f9", background: "#ffffff" }}>
                      <td style={{ padding: "14px 20px", fontWeight: 700, color: "#1e293b", fontSize: "0.92rem" }}>{off.name}</td>
                      <td style={{ padding: "14px 20px", color: "#475569", fontSize: "0.9rem" }}>{off.designation}</td>
                      <td style={{ padding: "14px 20px", fontSize: "0.9rem" }}>
                        {off.email ? (
                          <a href={`mailto:${off.email}`} style={{ color: "#e85d04", fontWeight: 600 }}>
                            {off.email}
                          </a>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td style={{ padding: "14px 20px", color: "#334155", fontSize: "0.9rem" }}>{off.phone || "080-46966966"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

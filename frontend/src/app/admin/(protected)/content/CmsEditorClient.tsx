"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CampusEvent, AlumniConversation, PortalData } from "@/lib/api";
import {
  saveCmsSectionAction,
  createCampusEventAction,
  deleteCampusEventAction,
  createConversationAction,
  deleteConversationAction,
} from "@/app/actions";

type TabId = "hero_about" | "leadership" | "services" | "contacts" | "events_quotes";

interface LeaderForm {
  name: string;
  designation: string;
  role_tag: string;
  message: string;
}

interface ServiceItemForm {
  title: string;
  description: string;
}

interface EcosystemLinkForm {
  label: string;
  description: string;
  url: string;
}

interface OfficialForm {
  name: string;
  designation: string;
  email: string;
  phone: string;
}

export default function CmsEditorClient({ initialData }: { initialData: PortalData }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("hero_about");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 1. Hero & About REVA
  const heroInit = (initialData.sections?.hero?.content_json ?? {}) as Record<string, string>;
  const aboutInit = (initialData.sections?.about_reva?.content_json ?? {}) as Record<string, string>;

  const [heroHeadline, setHeroHeadline] = useState(
    heroInit.headline || "Building Dreams. Designing Future. Connected Forever."
  );
  const [heroSubheadline, setHeroSubheadline] = useState(heroInit.subheadline || "");
  const [heroBadgePrimary, setHeroBadgePrimary] = useState(heroInit.badge_primary || "REVA UNIVERSITY • ACT 2012");
  const [heroBadgeSecondary, setHeroBadgeSecondary] = useState(heroInit.badge_secondary || "NAAC A+ ACCREDITED");
  const [heroBadgeTertiary, setHeroBadgeTertiary] = useState(heroInit.badge_tertiary || "35,000+ GLOBAL ALUMNI");
  const [heroBannerImage, setHeroBannerImage] = useState(heroInit.banner_image || "/reva_campus_main.jpg");

  const [studentsCount, setStudentsCount] = useState(aboutInit.students_count || "15,000+");
  const [alumniCount, setAlumniCount] = useState(aboutInit.alumni_count || "35,000+");
  const [ugPrograms, setUgPrograms] = useState(aboutInit.ug_programs || "49 Full-Time UG Programs");
  const [pgPrograms, setPgPrograms] = useState(aboutInit.pg_programs || "28 Full-Time & 2 Part-Time PG Programs");
  const [universityOverview, setUniversityOverview] = useState(aboutInit.university_overview || "");
  const [alumniOverview, setAlumniOverview] = useState(aboutInit.alumni_community_overview || "");

  // 2. Leadership Desk
  const leadershipInit = (initialData.sections?.leadership?.content_json ?? {}) as { leaders?: LeaderForm[] };
  const [leaders, setLeaders] = useState<LeaderForm[]>(
    leadershipInit.leaders || [
      { name: "Dr. P. Shyama Raju", designation: "Chancellor, REVA University", role_tag: "Chief Patron, RUAA", message: "" },
      { name: "Mr. Umesh S. Raju", designation: "Pro Chancellor, REVA University", role_tag: "Patron, RUAA", message: "" },
    ]
  );

  // 3. Services & Ecosystem
  const servicesInit = (initialData.sections?.services?.content_json ?? {}) as {
    abroad_connect?: { title: string; subtitle: string; items: ServiceItemForm[] };
    alumni_assist?: { title: string; subtitle: string; items: ServiceItemForm[] };
    social_activity?: { title: string; subtitle: string; items: ServiceItemForm[] };
    ecosystem_links?: EcosystemLinkForm[];
  };
  const [abroadItems, setAbroadItems] = useState<ServiceItemForm[]>(servicesInit.abroad_connect?.items || []);
  const [assistItems, setAssistItems] = useState<ServiceItemForm[]>(servicesInit.alumni_assist?.items || []);
  const [socialItems, setSocialItems] = useState<ServiceItemForm[]>(servicesInit.social_activity?.items || []);
  const [ecosystemLinks, setEcosystemLinks] = useState<EcosystemLinkForm[]>(servicesInit.ecosystem_links || []);

  // 4. Contacts
  const contactInit = (initialData.sections?.contact_directory?.content_json ?? {}) as {
    campus_name?: string;
    address?: string;
    phone?: string;
    emails?: string[];
    officials?: OfficialForm[];
  };
  const [campusName, setCampusName] = useState(contactInit.campus_name || "REVA University — Rukmini Knowledge Park");
  const [campusAddress, setCampusAddress] = useState(contactInit.address || "Kattigenahalli, Yelahanka, Bangalore 560064");
  const [campusPhone, setCampusPhone] = useState(contactInit.phone || "+91-90211 90211 / 080-46966966");
  const [campusEmails, setCampusEmails] = useState((contactInit.emails || ["alumni@reva.edu.in", "support@reva.edu.in"]).join(", "));
  const [officials, setOfficials] = useState<OfficialForm[]>(contactInit.officials || []);

  // 5. Events & Conversations
  const [events, setEvents] = useState<CampusEvent[]>(initialData.events || []);
  const [conversations, setConversations] = useState<AlumniConversation[]>(initialData.conversations || []);

  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventDate, setNewEventDate] = useState("2026-06-15");
  const [newEventCategory, setNewEventCategory] = useState("Alumni Talk");
  const [newEventSummary, setNewEventSummary] = useState("");

  const [newConvName, setNewConvName] = useState("");
  const [newConvBatch, setNewConvBatch] = useState("");
  const [newConvQuote, setNewConvQuote] = useState("");

  const clearAlerts = () => {
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleSaveHeroAndAbout = async () => {
    clearAlerts();
    setSaving(true);
    const res1 = await saveCmsSectionAction("hero", "REVA University AlumniSphere Hero", {
      ...heroInit,
      badge_primary: heroBadgePrimary,
      badge_secondary: heroBadgeSecondary,
      badge_tertiary: heroBadgeTertiary,
      headline: heroHeadline,
      subheadline: heroSubheadline,
      banner_image: heroBannerImage,
    });
    if (res1.error) {
      setSaving(false);
      setErrorMsg(res1.error);
      return;
    }

    const res2 = await saveCmsSectionAction("about_reva", "About REVA University & RUAA", {
      ...aboutInit,
      students_count: studentsCount,
      alumni_count: alumniCount,
      ug_programs: ugPrograms,
      pg_programs: pgPrograms,
      university_overview: universityOverview,
      alumni_community_overview: alumniOverview,
    });
    setSaving(false);
    if (res2.error) {
      setErrorMsg(res2.error);
      return;
    }
    setStatusMsg("Hero and About REVA sections saved to PostgreSQL.");
    router.refresh();
  };

  const handleSaveLeadership = async () => {
    clearAlerts();
    setSaving(true);
    const res = await saveCmsSectionAction("leadership", "From the Leadership Desk", { leaders });
    setSaving(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setStatusMsg("Leadership Desk messages updated.");
    router.refresh();
  };

  const handleSaveServices = async () => {
    clearAlerts();
    setSaving(true);
    const res = await saveCmsSectionAction("services", "Official Alumni Services & REVA Ecosystem", {
      abroad_connect: {
        title: servicesInit.abroad_connect?.title || "Abroad Connect",
        subtitle: servicesInit.abroad_connect?.subtitle || "Higher Studies & Global Chapters",
        items: abroadItems,
      },
      alumni_assist: {
        title: servicesInit.alumni_assist?.title || "Alumni Assist",
        subtitle: servicesInit.alumni_assist?.subtitle || "Registrar & Administrative Desk",
        items: assistItems,
      },
      social_activity: {
        title: servicesInit.social_activity?.title || "Social Activity & Giving Back",
        subtitle: servicesInit.social_activity?.subtitle || "Student Welfare & RUAA Impact",
        items: socialItems,
      },
      ecosystem_links: ecosystemLinks,
    });
    setSaving(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setStatusMsg("Services and REVA Ecosystem links saved.");
    router.refresh();
  };

  const handleSaveContacts = async () => {
    clearAlerts();
    setSaving(true);
    const emailList = campusEmails
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await saveCmsSectionAction("contact_directory", "Important University Contacts", {
      campus_name: campusName,
      address: campusAddress,
      phone: campusPhone,
      emails: emailList,
      officials,
    });
    setSaving(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setStatusMsg("Important University Contacts updated.");
    router.refresh();
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    setSaving(true);
    const res = await createCampusEventAction({
      title: newEventTitle,
      event_date: newEventDate,
      category: newEventCategory,
      summary: newEventSummary,
      is_published: true,
    });
    setSaving(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    if (res.data) {
      setEvents((prev) => [res.data as CampusEvent, ...prev]);
      setNewEventTitle("");
      setNewEventSummary("");
      setStatusMsg("Campus event published.");
      router.refresh();
    }
  };

  const handleDeleteEvent = async (id: number) => {
    clearAlerts();
    const res = await deleteCampusEventAction(id);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setEvents((prev) => prev.filter((item) => item.id !== id));
    setStatusMsg("Event deleted.");
    router.refresh();
  };

  const handleAddConversation = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    setSaving(true);
    const res = await createConversationAction({
      author_name: newConvName,
      batch_and_degree: newConvBatch,
      quote: newConvQuote,
      is_featured: true,
      display_order: conversations.length + 1,
    });
    setSaving(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    if (res.data) {
      setConversations((prev) => [...prev, res.data as AlumniConversation]);
      setNewConvName("");
      setNewConvBatch("");
      setNewConvQuote("");
      setStatusMsg("Alumni conversation added.");
      router.refresh();
    }
  };

  const handleDeleteConversation = async (id: number) => {
    clearAlerts();
    const res = await deleteConversationAction(id);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setStatusMsg("Conversation removed.");
    router.refresh();
  };

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "hero_about", label: "1. Hero & About REVA" },
    { id: "leadership", label: "2. Leadership Desk" },
    { id: "services", label: "3. Services & Ecosystem" },
    { id: "contacts", label: "4. Important Contacts" },
    { id: "events_quotes", label: "5. Events & Conversations" },
  ];

  return (
    <div>
      <div className="mb-md">
        <span className="badge-reva-navy mb-xs">INSTITUTIONAL CMS</span>
        <h1 style={{ fontSize: "1.95rem", marginTop: "0.25rem", color: "#1e293b" }}>
          Website Content Management
        </h1>
        <p className="text-secondary text-sm mt-xs">
          Edit Home, About REVA, Leadership messages, Alumni Services, University Contacts, Events, and Testimonials live in PostgreSQL.
        </p>
      </div>

      {/* Tab Navigation */}
      <div
        className="card mb-md flex gap-xs"
        style={{ padding: "0.55rem", background: "#f8f9fa", flexWrap: "wrap" }}
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                clearAlerts();
                setActiveTab(tab.id);
              }}
              style={{
                padding: "0.55rem 0.95rem",
                borderRadius: "6px",
                border: "none",
                cursor: "pointer",
                fontSize: "0.84rem",
                fontWeight: 600,
                background: active ? "#e85d04" : "transparent",
                color: active ? "#ffffff" : "#475569",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div
          className="mb-md text-sm"
          style={{
            padding: "0.8rem 1rem",
            borderRadius: "6px",
            background: "#fff7ed",
            border: "1px solid #fed7aa",
            color: "#c2410c",
            fontWeight: 600,
          }}
        >
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div
          className="mb-md text-sm"
          style={{
            padding: "0.8rem 1rem",
            borderRadius: "6px",
            background: "#fee2e2",
            border: "1px solid #dc2626",
            color: "#991b1b",
            fontWeight: 600,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* TAB 1: HERO & ABOUT REVA */}
      {activeTab === "hero_about" && (
        <div className="card flex flex-col gap-md" style={{ background: "#ffffff" }}>
          <h2 style={{ fontSize: "1.25rem", color: "#1e293b" }}>Hero Banner &amp; Badges</h2>
          <div className="grid grid-cols-3 gap-sm">
            <div>
              <label className="text-xs font-semibold mb-xs block">Primary Badge</label>
              <input className="input-field" value={heroBadgePrimary} onChange={(e) => setHeroBadgePrimary(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold mb-xs block">Secondary Badge</label>
              <input className="input-field" value={heroBadgeSecondary} onChange={(e) => setHeroBadgeSecondary(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold mb-xs block">Tertiary Badge</label>
              <input className="input-field" value={heroBadgeTertiary} onChange={(e) => setHeroBadgeTertiary(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block">Hero Headline</label>
            <input className="input-field" value={heroHeadline} onChange={(e) => setHeroHeadline(e.target.value)} />
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block">Hero Subheadline</label>
            <textarea rows={3} className="input-field" value={heroSubheadline} onChange={(e) => setHeroSubheadline(e.target.value)} />
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block">Hero Banner Image Path</label>
            <input className="input-field" value={heroBannerImage} onChange={(e) => setHeroBannerImage(e.target.value)} />
          </div>

          <hr style={{ borderColor: "#e5e7eb" }} />
          <h2 style={{ fontSize: "1.25rem", color: "#1e293b" }}>About REVA University &amp; Scale Metrics</h2>

          <div className="grid grid-cols-2 gap-sm">
            <div>
              <label className="text-xs font-semibold mb-xs block">Global Alumni Count</label>
              <input className="input-field" value={alumniCount} onChange={(e) => setAlumniCount(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold mb-xs block">Campus Students Count</label>
              <input className="input-field" value={studentsCount} onChange={(e) => setStudentsCount(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold mb-xs block">UG Programs Label</label>
              <input className="input-field" value={ugPrograms} onChange={(e) => setUgPrograms(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold mb-xs block">PG Programs Label</label>
              <input className="input-field" value={pgPrograms} onChange={(e) => setPgPrograms(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block">University Overview (Act 2012, CBCS &amp; CAGP)</label>
            <textarea rows={4} className="input-field" value={universityOverview} onChange={(e) => setUniversityOverview(e.target.value)} />
          </div>

          <div>
            <label className="text-xs font-semibold mb-xs block">Alumni Community (RUAA) Overview</label>
            <textarea rows={3} className="input-field" value={alumniOverview} onChange={(e) => setAlumniOverview(e.target.value)} />
          </div>

          <div className="flex justify-end">
            <button type="button" disabled={saving} onClick={handleSaveHeroAndAbout} className="btn btn-accent">
              {saving ? "Saving..." : "Save Hero & About REVA"}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: LEADERSHIP DESK */}
      {activeTab === "leadership" && (
        <div className="card flex flex-col gap-md" style={{ background: "#ffffff" }}>
          <div className="flex justify-between items-center">
            <h2 style={{ fontSize: "1.25rem", color: "#1e293b" }}>From the Leadership Desk</h2>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setLeaders((prev) => [...prev, { name: "", designation: "", role_tag: "REVA Leadership", message: "" }])}
            >
              + Add Leader
            </button>
          </div>

          {leaders.map((leader, idx) => (
            <div key={idx} style={{ padding: "1rem", background: "#f8f9fa", border: "1px solid #e5e7eb", borderRadius: "6px" }}>
              <div className="grid grid-cols-3 gap-sm mb-sm">
                <input
                  className="input-field"
                  placeholder="Full Name"
                  value={leader.name}
                  onChange={(e) =>
                    setLeaders((prev) => prev.map((l, i) => (i === idx ? { ...l, name: e.target.value } : l)))
                  }
                />
                <input
                  className="input-field"
                  placeholder="Designation"
                  value={leader.designation}
                  onChange={(e) =>
                    setLeaders((prev) => prev.map((l, i) => (i === idx ? { ...l, designation: e.target.value } : l)))
                  }
                />
                <input
                  className="input-field"
                  placeholder="Role Tag (e.g. Chief Patron)"
                  value={leader.role_tag}
                  onChange={(e) =>
                    setLeaders((prev) => prev.map((l, i) => (i === idx ? { ...l, role_tag: e.target.value } : l)))
                  }
                />
              </div>
              <textarea
                rows={3}
                className="input-field mb-xs"
                placeholder="Leadership vision message..."
                value={leader.message}
                onChange={(e) =>
                  setLeaders((prev) => prev.map((l, i) => (i === idx ? { ...l, message: e.target.value } : l)))
                }
              />
              {leaders.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLeaders((prev) => prev.filter((_, i) => i !== idx))}
                  style={{ fontSize: "0.78rem", color: "#dc2626", background: "transparent", border: "none", cursor: "pointer", fontWeight: 600 }}
                >
                  Remove Leader
                </button>
              )}
            </div>
          ))}

          <div className="flex justify-end">
            <button type="button" disabled={saving} onClick={handleSaveLeadership} className="btn btn-accent">
              {saving ? "Saving..." : "Save Leadership Desk"}
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: SERVICES & ECOSYSTEM */}
      {activeTab === "services" && (
        <div className="card flex flex-col gap-md" style={{ background: "#ffffff" }}>
          <h2 style={{ fontSize: "1.25rem", color: "#1e293b" }}>Services &amp; REVA Ecosystem</h2>

          {[
            { label: "Alumni Assist Items", list: assistItems, setter: setAssistItems },
            { label: "Abroad Connect Items", list: abroadItems, setter: setAbroadItems },
            { label: "Social Activity & Giving Back Items", list: socialItems, setter: setSocialItems },
          ].map((group) => (
            <div key={group.label} style={{ padding: "1rem", background: "#f8f9fa", borderRadius: "6px", border: "1px solid #e5e7eb" }}>
              <div className="flex justify-between items-center mb-sm">
                <strong style={{ color: "#1e293b" }}>{group.label}</strong>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: "0.3rem 0.65rem", fontSize: "0.78rem" }}
                  onClick={() => group.setter((prev) => [...prev, { title: "", description: "" }])}
                >
                  + Add Item
                </button>
              </div>
              <div className="flex flex-col gap-xs">
                {group.list.map((item, idx) => (
                  <div key={idx} className="grid gap-xs" style={{ gridTemplateColumns: "1fr 2fr auto", alignItems: "center" }}>
                    <input
                      className="input-field"
                      placeholder="Service title"
                      value={item.title}
                      onChange={(e) =>
                        group.setter((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                      }
                    />
                    <input
                      className="input-field"
                      placeholder="Description"
                      value={item.description}
                      onChange={(e) =>
                        group.setter((prev) => prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))
                      }
                    />
                    <button
                      type="button"
                      onClick={() => group.setter((prev) => prev.filter((_, i) => i !== idx))}
                      style={{ padding: "0.45rem 0.65rem", background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "4px", cursor: "pointer", fontSize: "0.75rem" }}
                    >
                      Del
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Ecosystem Links */}
          <div style={{ padding: "1rem", background: "#f8f9fa", borderRadius: "6px", border: "1px solid #e5e7eb" }}>
            <div className="flex justify-between items-center mb-sm">
              <strong style={{ color: "#1e293b" }}>REVA Ecosystem Links (&ldquo;Direct Me To&rdquo;)</strong>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: "0.3rem 0.65rem", fontSize: "0.78rem" }}
                onClick={() => setEcosystemLinks((prev) => [...prev, { label: "", description: "", url: "https://" }])}
              >
                + Add Link
              </button>
            </div>
            <div className="flex flex-col gap-xs">
              {ecosystemLinks.map((eco, idx) => (
                <div key={idx} className="grid gap-xs" style={{ gridTemplateColumns: "1fr 1.5fr 1.5fr auto", alignItems: "center" }}>
                  <input
                    className="input-field"
                    placeholder="Label"
                    value={eco.label}
                    onChange={(e) => setEcosystemLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))}
                  />
                  <input
                    className="input-field"
                    placeholder="Subtitle"
                    value={eco.description}
                    onChange={(e) => setEcosystemLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))}
                  />
                  <input
                    className="input-field"
                    placeholder="https://..."
                    value={eco.url}
                    onChange={(e) => setEcosystemLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    onClick={() => setEcosystemLinks((prev) => prev.filter((_, i) => i !== idx))}
                    style={{ padding: "0.45rem 0.65rem", background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "4px", cursor: "pointer", fontSize: "0.75rem" }}
                  >
                    Del
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button type="button" disabled={saving} onClick={handleSaveServices} className="btn btn-accent">
              {saving ? "Saving..." : "Save Services & Ecosystem"}
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: IMPORTANT CONTACTS */}
      {activeTab === "contacts" && (
        <div className="card flex flex-col gap-md" style={{ background: "#ffffff" }}>
          <h2 style={{ fontSize: "1.25rem", color: "#1e293b" }}>Campus Address &amp; Officials Directory</h2>
          <div className="grid grid-cols-2 gap-sm">
            <div>
              <label className="text-xs font-semibold mb-xs block">Campus Title</label>
              <input className="input-field" value={campusName} onChange={(e) => setCampusName(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold mb-xs block">Helpline Phones</label>
              <input className="input-field" value={campusPhone} onChange={(e) => setCampusPhone(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold mb-xs block">Address</label>
              <input className="input-field" value={campusAddress} onChange={(e) => setCampusAddress(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold mb-xs block">Support Emails (comma-separated)</label>
              <input className="input-field" value={campusEmails} onChange={(e) => setCampusEmails(e.target.value)} />
            </div>
          </div>

          <div className="flex justify-between items-center mt-xs">
            <strong style={{ color: "#1e293b" }}>University Officials ({officials.length})</strong>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: "0.35rem 0.75rem", fontSize: "0.8rem" }}
              onClick={() => setOfficials((prev) => [...prev, { name: "", designation: "", email: "", phone: "080-46966966" }])}
            >
              + Add Official
            </button>
          </div>

          <div className="flex flex-col gap-xs">
            {officials.map((off, idx) => (
              <div key={idx} className="grid gap-xs" style={{ gridTemplateColumns: "1.2fr 1.5fr 1.2fr 1fr auto", alignItems: "center" }}>
                <input
                  className="input-field"
                  placeholder="Name"
                  value={off.name}
                  onChange={(e) => setOfficials((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                />
                <input
                  className="input-field"
                  placeholder="Designation"
                  value={off.designation}
                  onChange={(e) => setOfficials((prev) => prev.map((x, i) => (i === idx ? { ...x, designation: e.target.value } : x)))}
                />
                <input
                  className="input-field"
                  placeholder="Email"
                  value={off.email}
                  onChange={(e) => setOfficials((prev) => prev.map((x, i) => (i === idx ? { ...x, email: e.target.value } : x)))}
                />
                <input
                  className="input-field"
                  placeholder="Phone"
                  value={off.phone}
                  onChange={(e) => setOfficials((prev) => prev.map((x, i) => (i === idx ? { ...x, phone: e.target.value } : x)))}
                />
                <button
                  type="button"
                  onClick={() => setOfficials((prev) => prev.filter((_, i) => i !== idx))}
                  style={{ padding: "0.45rem 0.65rem", background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "4px", cursor: "pointer", fontSize: "0.75rem" }}
                >
                  Del
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button type="button" disabled={saving} onClick={handleSaveContacts} className="btn btn-accent">
              {saving ? "Saving..." : "Save Important Contacts"}
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: EVENTS & CONVERSATIONS */}
      {activeTab === "events_quotes" && (
        <div className="grid grid-cols-2 gap-md" style={{ alignItems: "start" }}>
          {/* Events */}
          <div className="card flex flex-col gap-md" style={{ background: "#ffffff" }}>
            <h2 style={{ fontSize: "1.2rem", color: "#1e293b" }}>Campus Events &amp; Reports</h2>
            <form onSubmit={handleAddEvent} className="flex flex-col gap-xs" style={{ padding: "0.9rem", background: "#f8f9fa", borderRadius: "6px", border: "1px solid #e5e7eb" }}>
              <input
                required
                className="input-field"
                placeholder="Event Title"
                value={newEventTitle}
                onChange={(e) => setNewEventTitle(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-xs">
                <input type="date" required className="input-field" value={newEventDate} onChange={(e) => setNewEventDate(e.target.value)} />
                <select className="input-field" value={newEventCategory} onChange={(e) => setNewEventCategory(e.target.value)}>
                  <option value="Alumni Talk">Alumni Talk</option>
                  <option value="Induction">Induction</option>
                  <option value="Reunion">Reunion</option>
                  <option value="Workshop">Workshop</option>
                </select>
              </div>
              <textarea
                required
                rows={2}
                className="input-field"
                placeholder="Event summary..."
                value={newEventSummary}
                onChange={(e) => setNewEventSummary(e.target.value)}
              />
              <button type="submit" disabled={saving} className="btn btn-accent">
                + Publish Event
              </button>
            </form>

            <div className="flex flex-col gap-xs">
              {events.map((ev) => (
                <div key={ev.id} style={{ padding: "0.75rem", border: "1px solid #e5e7eb", borderRadius: "6px", display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "start" }}>
                  <div>
                    <div className="text-xs font-semibold" style={{ color: "#e85d04" }}>
                      {ev.category} &bull; {ev.event_date}
                    </div>
                    <div className="font-semibold text-sm" style={{ color: "#1e293b" }}>{ev.title}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(ev.id)}
                    style={{ padding: "0.3rem 0.55rem", background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "4px", cursor: "pointer", fontSize: "0.75rem" }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Alumni Conversations */}
          <div className="card flex flex-col gap-md" style={{ background: "#ffffff" }}>
            <h2 style={{ fontSize: "1.2rem", color: "#1e293b" }}>Alumni Conversations (Testimonials)</h2>
            <form onSubmit={handleAddConversation} className="flex flex-col gap-xs" style={{ padding: "0.9rem", background: "#f8f9fa", borderRadius: "6px", border: "1px solid #e5e7eb" }}>
              <input
                required
                className="input-field"
                placeholder="Alumnus Full Name"
                value={newConvName}
                onChange={(e) => setNewConvName(e.target.value)}
              />
              <input
                required
                className="input-field"
                placeholder="Degree & Batch (e.g. B.Tech AI&DS, 2022-2026)"
                value={newConvBatch}
                onChange={(e) => setNewConvBatch(e.target.value)}
              />
              <textarea
                required
                rows={3}
                className="input-field"
                placeholder="Testimonial quote..."
                value={newConvQuote}
                onChange={(e) => setNewConvQuote(e.target.value)}
              />
              <button type="submit" disabled={saving} className="btn btn-primary">
                + Add Conversation
              </button>
            </form>

            <div className="flex flex-col gap-xs">
              {conversations.map((conv) => (
                <div key={conv.id} style={{ padding: "0.75rem", border: "1px solid #e5e7eb", borderRadius: "6px", display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "start" }}>
                  <div>
                    <div className="font-semibold text-sm" style={{ color: "#1e293b" }}>{conv.author_name}</div>
                    <div className="text-xs" style={{ color: "#64748b" }}>{conv.batch_and_degree}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(conv.id)}
                    style={{ padding: "0.3rem 0.55rem", background: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "4px", cursor: "pointer", fontSize: "0.75rem" }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

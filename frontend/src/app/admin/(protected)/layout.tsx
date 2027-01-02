import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession, getAlumniSession, logout } from "@/app/actions";
import { getAdminInquiries } from "@/lib/adminApi";

async function AdminRoleGuard({ children }: { children: React.ReactNode }) {
  const alumniSession = await getAlumniSession();
  const isAdmin = await getAdminSession();

  if (alumniSession) {
    redirect("/alumni");
  }
  if (!isAdmin) {
    redirect("/login?portal=admin");
  }

  let openInquiriesCount = 0;
  try {
    const inquiriesSummary = await getAdminInquiries("open");
    openInquiriesCount = inquiriesSummary.open_count ?? 0;
  } catch {
    openInquiriesCount = 0;
  }

  return (
    <div className="container py-lg">
      <div className="grid gap-lg admin-sidebar-grid">
        <aside>
          <div
            className="card flex flex-col gap-xs"
            style={{ position: "sticky", top: "92px", background: "#ffffff", borderTop: "3px solid #e85d04" }}
          >
            <span className="badge-reva-navy mb-xs" style={{ alignSelf: "flex-start" }}>
              ADMINISTRATION
            </span>
            <h2 className="mb-sm" style={{ fontSize: "1.15rem", color: "#1e293b" }}>Control Panel</h2>
            <Link
              href="/admin"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#334155" }}
            >
              Dashboard
            </Link>
            <Link
              href="/admin/alumni"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#334155" }}
            >
              Alumni Management
            </Link>
            <Link
              href="/admin/content"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#c2410c", background: "#fff7ed" }}
            >
              Website Content (CMS)
            </Link>
            <Link
              href="/admin/announcements"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#334155" }}
            >
              Announcements
            </Link>
            <Link
              href="/admin/inquiries"
              className="font-semibold text-sm flex items-center justify-between"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#1e293b" }}
            >
              <span>Helpdesk Inquiries</span>
              {openInquiriesCount > 0 && (
                <span
                  style={{
                    minWidth: "22px",
                    height: "20px",
                    padding: "0 6px",
                    borderRadius: "4px",
                    background: "#e85d04",
                    color: "#ffffff",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {openInquiriesCount}
                </span>
              )}
            </Link>
            <Link
              href="/admin/import"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#e85d04" }}
            >
              Import Excel Data
            </Link>

            <hr style={{ margin: "0.85rem 0", borderColor: "#e5e7eb" }} />

            <form action={logout}>
              <button type="submit" className="btn btn-outline" style={{ width: "100%" }}>
                Sign Out
              </button>
            </form>
          </div>
        </aside>
        <main style={{ minWidth: 0 }}>{children}</main>
      </div>
    </div>
  );
}

export default function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="container py-lg text-center text-secondary">Verifying administrator access...</div>}>
      <AdminRoleGuard>{children}</AdminRoleGuard>
    </Suspense>
  );
}

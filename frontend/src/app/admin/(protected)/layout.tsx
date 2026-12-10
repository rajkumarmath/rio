import Link from "next/link";
import { logout } from "@/app/actions";

export default function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="container py-lg">
      <div className="grid gap-lg admin-sidebar-grid">
        <aside>
          <div className="card flex flex-col gap-xs" style={{ position: "sticky", top: "92px", background: "#111827" }}>
            <span className="badge-reva-navy mb-xs" style={{ alignSelf: "flex-start" }}>
              ADMINISTRATION
            </span>
            <h2 className="mb-sm" style={{ fontSize: "1.15rem" }}>Control Panel</h2>
            <Link
              href="/admin"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#e2e8f0" }}
            >
              Dashboard
            </Link>
            <Link
              href="/admin/alumni"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#e2e8f0" }}
            >
              Alumni Management
            </Link>
            <Link
              href="/admin/announcements"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#e2e8f0" }}
            >
              Announcements
            </Link>
            <Link
              href="/admin/import"
              className="font-semibold text-sm"
              style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", color: "#fb923c" }}
            >
              Import Excel Data
            </Link>

            <hr style={{ margin: "0.85rem 0", borderColor: "rgba(255, 255, 255, 0.08)" }} />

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

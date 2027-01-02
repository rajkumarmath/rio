import { getAdminStats } from "@/lib/adminApi";
import Link from "next/link";
import { redirect } from "next/navigation";

export const instant = false;

export default async function AdminDashboard() {
  let stats = null;
  let error: string | null = null;

  try {
    stats = await getAdminStats();
  } catch (err: unknown) {
    if (typeof err === "object" && err !== null && "status" in err && (err as { status: number }).status === 401) {
      redirect("/login?portal=admin");
    }
    error = err instanceof Error ? err.message : "Failed to load dashboard stats.";
  }

  return (
    <div>
      <div className="mb-lg">
        <span className="badge-reva-navy mb-xs">OVERVIEW</span>
        <h1 style={{ fontSize: "2rem", marginTop: "0.35rem" }}>Admin Dashboard</h1>
      </div>

      {error && (
        <div
          className="card text-center mb-lg"
          style={{ color: "#991b1b", background: "#fee2e2", borderColor: "#dc2626" }}
        >
          {error}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 gap-md mb-lg">
          <div className="card flex flex-col items-center justify-center py-lg" style={{ background: "#ffffff", borderTop: "3px solid #e85d04" }}>
            <span style={{ fontSize: "2.8rem", fontWeight: 700, color: "#e85d04" }}>{stats.alumni_count}</span>
            <span className="text-secondary font-semibold text-sm">Total Alumni Records</span>
          </div>
          <div className="card flex flex-col items-center justify-center py-lg" style={{ background: "#ffffff", borderTop: "3px solid #1e293b" }}>
            <span style={{ fontSize: "2.8rem", fontWeight: 700, color: "#1e293b" }}>{stats.announcements_count}</span>
            <span className="text-secondary font-semibold text-sm">Published Announcements</span>
          </div>
          <div className="card flex flex-col items-center justify-center py-lg" style={{ background: "#ffffff", borderTop: "3px solid #d97706" }}>
            <span style={{ fontSize: "2.8rem", fontWeight: 700, color: "#d97706" }}>{stats.departments_count}</span>
            <span className="text-secondary font-semibold text-sm">Programs / Departments</span>
          </div>
          <div className="card flex flex-col items-center justify-center py-lg" style={{ background: "#ffffff", borderTop: "3px solid #1e293b" }}>
            <span style={{ fontSize: "2.8rem", fontWeight: 700, color: "#1e293b" }}>{stats.batches_count}</span>
            <span className="text-secondary font-semibold text-sm">Graduation Batches</span>
          </div>
        </div>
      )}

      <div className="card" style={{ background: "#ffffff" }}>
        <h2 className="mb-md" style={{ fontSize: "1.2rem", color: "#1e293b" }}>Quick Actions</h2>
        <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
          <Link href="/admin/import" className="btn btn-accent">
            Import Excel Workbook
          </Link>
          <Link href="/admin/alumni" className="btn btn-primary">
            Manage Alumni Directory
          </Link>
          <Link href="/admin/content" className="btn btn-outline">
            Edit Website Content (CMS)
          </Link>
          <Link href="/admin/announcements/new" className="btn btn-outline">
            Create Announcement
          </Link>
        </div>
      </div>
    </div>
  );
}

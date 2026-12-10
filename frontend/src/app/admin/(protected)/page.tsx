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
      redirect("/admin/login");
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
          style={{ color: "#fca5a5", background: "rgba(127, 29, 29, 0.25)", borderColor: "#ef4444" }}
        >
          {error}
        </div>
      )}

      {stats && (
        <div className="grid grid-cols-2 gap-md mb-lg">
          <div className="card flex flex-col items-center justify-center py-lg" style={{ background: "#111827" }}>
            <span style={{ fontSize: "2.8rem", fontWeight: 700, color: "#fb923c" }}>{stats.alumni_count}</span>
            <span className="text-secondary font-semibold text-sm">Total Alumni Records</span>
          </div>
          <div className="card flex flex-col items-center justify-center py-lg" style={{ background: "#111827" }}>
            <span style={{ fontSize: "2.8rem", fontWeight: 700, color: "#38bdf8" }}>{stats.announcements_count}</span>
            <span className="text-secondary font-semibold text-sm">Published Announcements</span>
          </div>
          <div className="card flex flex-col items-center justify-center py-lg" style={{ background: "#111827" }}>
            <span style={{ fontSize: "2.8rem", fontWeight: 700, color: "#a5b4fc" }}>{stats.departments_count}</span>
            <span className="text-secondary font-semibold text-sm">Programs / Departments</span>
          </div>
          <div className="card flex flex-col items-center justify-center py-lg" style={{ background: "#111827" }}>
            <span style={{ fontSize: "2.8rem", fontWeight: 700, color: "#f8fafc" }}>{stats.batches_count}</span>
            <span className="text-secondary font-semibold text-sm">Graduation Batches</span>
          </div>
        </div>
      )}

      <div className="card" style={{ background: "#111827" }}>
        <h2 className="mb-md" style={{ fontSize: "1.2rem" }}>Quick Actions</h2>
        <div className="flex gap-sm" style={{ flexWrap: "wrap" }}>
          <Link href="/admin/import" className="btn btn-accent">
            Import Excel Workbook
          </Link>
          <Link href="/admin/alumni" className="btn btn-primary">
            Manage Alumni Directory
          </Link>
          <Link href="/admin/announcements/new" className="btn btn-outline">
            Create Announcement
          </Link>
        </div>
      </div>
    </div>
  );
}

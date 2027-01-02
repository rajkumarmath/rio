import { getAdminAlumni } from "@/lib/adminApi";
import Link from "next/link";
import { redirect } from "next/navigation";
import PaginationBar from "@/components/PaginationBar";
import DeleteButton from "./DeleteButton";
import AdminAlumniControls from "./AdminAlumniControls";

export const instant = false;

const VALID_ADMIN_LIMITS = [10, 25, 50, 100];

export default async function AdminAlumniList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const page = typeof sp.page === "string" ? Math.max(1, parseInt(sp.page, 10) || 1) : 1;
  const rawLimit = typeof sp.limit === "string" ? parseInt(sp.limit, 10) : 25;
  const limit = VALID_ADMIN_LIMITS.includes(rawLimit) ? rawLimit : 25;

  const search = typeof sp.search === "string" ? sp.search : typeof sp.q === "string" ? sp.q : "";
  const program = typeof sp.program === "string" ? sp.program : "all";
  const section = typeof sp.section === "string" ? sp.section : "all";
  const placement_status = typeof sp.placement_status === "string" ? sp.placement_status : "all";
  const claimed_status = typeof sp.claimed_status === "string" ? sp.claimed_status : "all";

  let data = null;
  let error: string | null = null;

  try {
    data = await getAdminAlumni({
      page,
      limit,
      search,
      program,
      section,
      placement_status,
      claimed_status,
    });
  } catch (err: unknown) {
    if (typeof err === "object" && err !== null && "status" in err && (err as { status: number }).status === 401) {
      redirect("/login?portal=admin");
    }
    error = err instanceof Error ? err.message : "Failed to load alumni.";
  }

  const queryParams: Record<string, string | undefined> = {
    search: search || undefined,
    program: program !== "all" ? program : undefined,
    section: section !== "all" ? section : undefined,
    placement_status: placement_status !== "all" ? placement_status : undefined,
    claimed_status: claimed_status !== "all" ? claimed_status : undefined,
  };

  return (
    <div>
      <AdminAlumniControls
        initialSearch={search}
        initialProgram={program}
        initialSection={section}
        initialPlacement={placement_status}
        initialClaimed={claimed_status}
        pageSize={limit}
        totalCount={data?.total ?? 0}
      />

      {error && (
        <div
          className="card text-center"
          style={{ color: "#991b1b", background: "#fee2e2", borderColor: "#dc2626" }}
        >
          {error}
        </div>
      )}

      {data && data.items.length === 0 && !error && (
        <div className="card text-center text-secondary py-lg">
          No alumni records match your current search or filter criteria.
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className="card" style={{ padding: 0, overflowX: "auto", background: "#ffffff" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", minWidth: "780px" }}>
            <thead>
              <tr style={{ background: "#f8f9fa" }}>
                <th>SRN</th>
                <th>Name</th>
                <th>Program &amp; Sec</th>
                <th>Company</th>
                <th>Claimed Status</th>
                <th>Contact / Email</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((alumnus) => {
                const displayName = alumnus.name || `${alumnus.first_name} ${alumnus.last_name}`.trim();
                const email = alumnus.reva_email || alumnus.personal_email || alumnus.email || "N/A";
                const phone = alumnus.contact_no || alumnus.phone;
                return (
                  <tr key={alumnus.id}>
                    <td>
                      <span
                        style={{
                          padding: "0.18rem 0.5rem",
                          borderRadius: "4px",
                          background: "#f1f5f9",
                          border: "1px solid #cbd5e1",
                          color: "#1e293b",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                        }}
                      >
                        {alumnus.srn || `#${alumnus.id}`}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600, color: "#1e293b" }}>{displayName}</td>
                    <td style={{ color: "#475569" }}>
                      {alumnus.program || alumnus.department?.code || "—"}
                      {alumnus.section ? ` • Sec ${alumnus.section}` : ""}
                    </td>
                    <td>
                      {alumnus.company ? (
                        <span
                          style={{
                            padding: "0.18rem 0.55rem",
                            borderRadius: "4px",
                            background: "#fff7ed",
                            border: "1px solid #fed7aa",
                            color: "#c2410c",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                          }}
                        >
                          {alumnus.company}
                        </span>
                      ) : (
                        <span style={{ color: "#64748b", fontSize: "0.8rem" }}>Unplaced</span>
                      )}
                    </td>
                    <td>
                      {alumnus.is_claimed ? (
                        <span className="badge-claimed">Claimed</span>
                      ) : (
                        <span className="tag">Unclaimed</span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: "0.8rem", color: "#1e293b" }}>{email}</div>
                      {phone && <div style={{ fontSize: "0.73rem", color: "#64748b" }}>{phone}</div>}
                    </td>
                    <td>
                      <div className="flex gap-xs">
                        <Link
                          href={`/admin/alumni/${alumnus.id}/edit`}
                          className="btn btn-outline"
                          style={{ padding: "0.28rem 0.7rem", fontSize: "0.78rem" }}
                        >
                          Edit
                        </Link>
                        <DeleteButton id={alumnus.id} type="alumni" />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && (
        <PaginationBar
          basePath="/admin/alumni"
          currentPage={data.page}
          totalPages={data.total_pages ?? data.pages}
          totalItems={data.total}
          pageSize={data.limit ?? limit}
          pageSizeOptions={VALID_ADMIN_LIMITS}
          pageSizeLabel="Rows per page"
          queryParams={queryParams}
        />
      )}
    </div>
  );
}

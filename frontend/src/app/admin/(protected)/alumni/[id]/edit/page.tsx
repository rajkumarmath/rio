import { getAdminAlumniProfile } from "@/lib/adminApi";
import EditAlumniForm from "./EditAlumniForm";
import { notFound } from "next/navigation";

export const instant = false;

export default async function EditAlumniPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let data = null;

  try {
    data = await getAdminAlumniProfile(parseInt(id, 10));
  } catch (err: unknown) {
    if (typeof err === "object" && err !== null && "status" in err && (err as { status: number }).status === 404) {
      notFound();
    }
  }

  if (!data) {
    return (
      <div className="card text-center" style={{ color: "#991b1b", background: "#fee2e2", borderColor: "#dc2626" }}>
        Error loading profile.
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-md" style={{ color: "#1e293b" }}>Edit Alumni</h1>
      <EditAlumniForm initialData={data} />
    </div>
  );
}

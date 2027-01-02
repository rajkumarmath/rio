import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAdminPortalData } from "@/lib/adminApi";
import CmsEditorClient from "./CmsEditorClient";

export const instant = false;

async function AdminCmsLoader() {
  let portalData = null;
  let error: string | null = null;

  try {
    portalData = await getAdminPortalData();
  } catch (err: unknown) {
    if (typeof err === "object" && err !== null && "status" in err && (err as { status: number }).status === 401) {
      redirect("/login?portal=admin");
    }
    error = err instanceof Error ? err.message : "Failed to load CMS portal content.";
  }

  if (error || !portalData) {
    return (
      <div className="card text-center" style={{ color: "#991b1b", background: "#fee2e2", borderColor: "#dc2626" }}>
        {error || "Unable to load website content."}
      </div>
    );
  }

  return <CmsEditorClient initialData={portalData} />;
}

export default function AdminCmsContentPage() {
  return (
    <Suspense fallback={<div className="card text-center text-secondary">Loading CMS editor...</div>}>
      <AdminCmsLoader />
    </Suspense>
  );
}

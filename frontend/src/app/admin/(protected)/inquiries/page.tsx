import { getAdminInquiries } from "@/lib/adminApi";
import InquiriesClient from "./InquiriesClient";

export default async function AdminInquiriesPage() {
  let initialItems: Awaited<ReturnType<typeof getAdminInquiries>>["items"] = [];
  let initialOpenCount = 0;

  try {
    const res = await getAdminInquiries("all");
    initialItems = res.items || [];
    initialOpenCount = res.open_count ?? 0;
  } catch {
    initialItems = [];
    initialOpenCount = 0;
  }

  return <InquiriesClient initialItems={initialItems} initialOpenCount={initialOpenCount} />;
}

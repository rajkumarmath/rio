import { redirect } from "next/navigation";

export const instant = false;

export default async function DirectoryRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const [key, val] of Object.entries(sp)) {
    if (typeof val === "string" && val.trim() !== "") {
      params.set(key, val.trim());
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (item.trim() !== "") params.append(key, item.trim());
      }
    }
  }
  const qs = params.toString();
  redirect(qs ? `/alumni?${qs}` : "/alumni");
}

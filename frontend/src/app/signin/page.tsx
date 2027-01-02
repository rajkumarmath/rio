import { redirect } from "next/navigation";

export const instant = false;

export default async function SignInRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  if (typeof sp.role === "string" && sp.role.trim()) {
    params.set("portal", sp.role.trim().toLowerCase());
  }
  if (typeof sp.reset === "string" && sp.reset.trim()) {
    params.set("reset", sp.reset.trim());
  }
  const qs = params.toString();
  redirect(qs ? `/login?${qs}` : "/login");
}

import Navbar, { NavbarUserBadge } from "./Navbar";
import { getAdminSession, getAlumniSession } from "@/app/actions";

export default async function NavbarAuth() {
  const isAdmin = await getAdminSession();
  const alumniSession = !isAdmin ? await getAlumniSession() : null;

  let userBadge: NavbarUserBadge | null = null;
  if (isAdmin) {
    userBadge = { role: "admin", label: "Admin Panel", href: "/admin" };
  } else if (alumniSession) {
    userBadge = {
      role: "alumni",
      label: alumniSession.srn || alumniSession.first_name || "My Profile",
      href: `/alumni/${alumniSession.alumni_id}`,
    };
  }

  return <Navbar userBadge={userBadge} />;
}

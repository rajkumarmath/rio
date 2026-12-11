import Navbar, { NavbarUserBadge } from "./Navbar";
import { getAlumniSession } from "@/app/actions";

export default async function NavbarAuth() {
  // Never show an Admin Panel button in the public navbar
  const alumniSession = await getAlumniSession();

  let userBadge: NavbarUserBadge | null = null;
  if (alumniSession) {
    userBadge = {
      role: "alumni",
      alumniId: alumniSession.alumni_id,
      label: alumniSession.srn || alumniSession.first_name || "My Profile",
      href: `/alumni/${alumniSession.alumni_id}`,
    };
  }

  return <Navbar key={userBadge ? `alumni-${userBadge.alumniId}` : "guest"} userBadge={userBadge} />;
}

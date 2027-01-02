import type { Metadata } from "next";
import { getReferrals, ReferralPost } from "@/lib/api";
import { getAlumniSession } from "@/app/actions";
import ReferralsClient from "./ReferralsClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Jobs & Alumni Referrals Board",
  description:
    "Discover verified job openings, internships, and direct alumni referrals shared by REVA University graduates across top global technology firms and startups.",
  alternates: { canonical: "/referrals" },
  openGraph: {
    title: "Jobs & Alumni Referrals Board | REVA AlumniSphere",
    description:
      "Discover verified job openings, internships, and direct alumni referrals shared by REVA University graduates across top global technology firms and startups.",
    url: "https://revagrads.vercel.app/referrals",
    siteName: "REVA AlumniSphere",
    type: "website",
  },
};

export default async function ReferralsPage() {
  const alumniSession = await getAlumniSession();
  let items: ReferralPost[] = [];

  try {
    const res = await getReferrals({ limit: 50 });
    items = res.items || [];
  } catch {
    items = [];
  }

  return (
    <ReferralsClient
      initialReferrals={items}
      isAlumniSignedIn={Boolean(alumniSession?.token)}
      signedInAlumniId={alumniSession?.alumni_id ? Number(alumniSession.alumni_id) : null}
    />
  );
}

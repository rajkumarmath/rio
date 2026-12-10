import { getReferrals, ReferralPost } from "@/lib/api";
import { getAlumniSession } from "@/app/actions";
import ReferralsClient from "./ReferralsClient";

export const instant = false;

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

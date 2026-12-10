import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getAlumniProfile } from "@/lib/api";
import { getAlumniSession, getAdminSession, getActiveAuthToken } from "@/app/actions";
import EditProfileClient from "./EditProfileClient";
import AlumniAuthGate from "./AlumniAuthGate";

export const instant = false;

export default async function EditAlumniProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = parseInt(id, 10);
  const authToken = await getActiveAuthToken();

  let profile = null;
  try {
    profile = await getAlumniProfile(numId, authToken);
  } catch {
    notFound();
  }

  if (!profile) {
    notFound();
  }

  const alumniSession = await getAlumniSession();
  const isAdmin = await getAdminSession();

  if (isAdmin) {
    redirect(`/admin/alumni/${numId}/edit`);
  }

  const isAuthorizedAlumnus = Boolean(
    profile.is_claimed &&
    alumniSession &&
    Number(alumniSession.alumni_id) === numId
  );

  return (
    <Suspense
      fallback={
        <div className="container py-lg text-center text-secondary">
          Loading alumni profile verification...
        </div>
      }
    >
      {isAuthorizedAlumnus ? (
        <EditProfileClient id={id} authToken={alumniSession?.token} />
      ) : (
        <AlumniAuthGate
          id={id}
          srn={profile.srn}
          name={profile.name || `${profile.first_name} ${profile.last_name}`}
        />
      )}
    </Suspense>
  );
}

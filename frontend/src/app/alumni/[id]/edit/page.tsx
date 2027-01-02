import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getAlumniProfile } from "@/lib/api";
import { getAlumniSession } from "@/app/actions";
import EditProfileClient from "./EditProfileClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Edit Alumni Profile",
  robots: { index: false, follow: false },
};

export default async function EditAlumniProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numId = parseInt(id, 10);
  if (Number.isNaN(numId)) {
    notFound();
  }

  const alumniSession = await getAlumniSession();

  // Strict alumni isolation: only the exact claimed alumnus can edit their profile here
  if (!alumniSession || Number(alumniSession.alumni_id) !== numId) {
    redirect("/signin");
  }

  let profile = null;
  try {
    profile = await getAlumniProfile(numId, alumniSession.token);
  } catch {
    notFound();
  }

  if (!profile || !profile.is_claimed) {
    redirect("/signin");
  }

  return (
    <Suspense
      fallback={
        <div className="container py-lg text-center text-secondary">
          Loading alumni profile editor...
        </div>
      }
    >
      <EditProfileClient
        id={id}
        authToken={alumniSession.token}
        sessionAlumniId={alumniSession.alumni_id}
      />
    </Suspense>
  );
}

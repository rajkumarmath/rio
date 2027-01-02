import type { Metadata } from "next";
import { Suspense } from "react";
import ClaimProfileClient from "./ClaimProfileClient";

export const instant = false;

export const metadata: Metadata = {
  title: "Claim Alumni Profile",
  robots: { index: false, follow: false },
};

export default function ClaimProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="container py-lg text-center text-secondary">
          Loading alumni records...
        </div>
      }
    >
      <ClaimProfileClient />
    </Suspense>
  );
}

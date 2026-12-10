"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAlumniAction, deleteAnnouncementAction } from "@/app/actions";

export default function DeleteButton({ id, type }: { id: number; type: "alumni" | "announcement" }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleDelete = () => {
    if (!confirm(`Are you sure you want to delete this ${type}? This action cannot be undone.`)) {
      return;
    }

    startTransition(async () => {
      const res =
        type === "alumni"
          ? await deleteAlumniAction(id)
          : await deleteAnnouncementAction(id);

      if (res?.error) {
        alert(res.error);
      } else {
        router.refresh();
      }
    });
  };

  return (
    <button
      onClick={handleDelete}
      className="btn btn-outline"
      style={{
        color: "#fca5a5",
        borderColor: "rgba(239, 68, 68, 0.45)",
        background: "rgba(127, 29, 29, 0.2)",
        padding: "0.28rem 0.7rem",
        fontSize: "0.78rem",
      }}
      disabled={isPending}
    >
      {isPending ? "Deleting..." : "Delete"}
    </button>
  );
}

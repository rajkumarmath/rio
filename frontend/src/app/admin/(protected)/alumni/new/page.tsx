"use client";

import { createAlumniAction } from "@/app/actions";
import AdminAlumniForm from "../AdminAlumniForm";

export default function AddAlumniPage() {
  return (
    <div>
      <h1 className="mb-md" style={{ color: "#1e293b" }}>Add New Alumni</h1>
      <AdminAlumniForm submitLabel="Save Alumni" onSubmitAction={createAlumniAction} />
    </div>
  );
}

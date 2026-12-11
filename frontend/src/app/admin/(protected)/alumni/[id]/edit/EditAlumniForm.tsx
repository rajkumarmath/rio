"use client";

import { Alumni } from "@/lib/api";
import { editAlumniAction } from "@/app/actions";
import AdminAlumniForm from "../../AdminAlumniForm";

export default function EditAlumniForm({ initialData }: { initialData: Alumni }) {
  return (
    <AdminAlumniForm
      initialData={initialData}
      submitLabel="Update Alumni"
      onSubmitAction={(formData: FormData) => editAlumniAction(initialData.id, formData)}
    />
  );
}

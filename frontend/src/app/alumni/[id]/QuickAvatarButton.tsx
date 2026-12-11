"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadAlumniAvatarAction } from "@/app/actions";

export default function QuickAvatarButton({ alumniId }: { alumniId: number }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);

    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadAlumniAvatarAction(alumniId, fd);
    setUploading(false);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    router.refresh();
  };

  return (
    <div style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start" }}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        style={{ display: "none" }}
        onChange={handleFileChange}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => fileInputRef.current?.click()}
        className="btn btn-outline"
        style={{ fontSize: "0.86rem" }}
      >
        {uploading ? "Uploading Photo..." : "Add Profile Photo"}
      </button>
      {errorMsg && (
        <span className="text-xs mt-xs" style={{ color: "#991b1b" }}>
          {errorMsg}
        </span>
      )}
    </div>
  );
}

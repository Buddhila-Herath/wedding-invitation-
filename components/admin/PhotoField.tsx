"use client";

import { useState, type ChangeEvent } from "react";
import { Upload } from "lucide-react";
import { useEditorApi } from "@/components/admin/EditorApi";
import { adminFetch, type ApiResult } from "@/lib/api-client";
import { checkPhotoFile, checkPhotoSize, PHOTO_HINT, PHOTO_RULES } from "@/lib/wedding/photo-rules";
import { useStatusToasts } from "@/components/ui/Toast";

/** Shrinks large phone photos in the browser before uploading. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This file could not be opened as a photo. It may be damaged.");
  });
  const problem = checkPhotoSize(bitmap.width, bitmap.height);
  if (problem) throw new Error(problem);
  const scale = Math.min(1, PHOTO_RULES.resizeTo / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not read that photo."))), "image/webp", 0.85));
}

export default function PhotoField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (url: string) => void }) {
  const api = useEditorApi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useStatusToasts(error);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const problem = checkPhotoFile(file);
    setError(problem);
    if (problem) {
      input.value = "";
      return;
    }
    setBusy(true);
    try {
      const body = await shrink(file);
      if (body.size > PHOTO_RULES.maxUploadBytes) throw new Error("This photo is still over 2 MB after shrinking. Choose another.");
      const response = await adminFetch(api.images, { method: "POST", headers: { "Content-Type": body.type }, body });
      const result = await response.json() as ApiResult<{ url: string }>;
      if (!result.success) throw new Error(result.error);
      onChange(result.data.url);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Unable to upload the photo.");
    } finally {
      setBusy(false);
      input.value = "";
    }
  }

  return (
    <div className="min-w-0 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <div className="mt-2 flex flex-wrap gap-3">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail of any allowed source
          <img alt="" className="h-12 w-12 shrink-0 rounded-lg border border-[#E6E0D4] object-cover" src={value} />
        )}
        <input
          className="min-w-0 flex-[1_1_9rem] rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-3 font-normal"
          id={id}
          maxLength={2048}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Upload a photo or paste a link"
          value={value}
        />
        <label className="inline-flex cursor-pointer items-center gap-1 min-h-12 whitespace-nowrap rounded-xl border border-[#E6E0D4] bg-white px-3 font-normal focus-within:ring-2 focus-within:ring-[#A88739]">
          <Upload size={15} aria-hidden="true" /> {busy ? "Uploading..." : "Upload"}
          <input accept="image/jpeg,image/png,image/webp" aria-label={`Upload ${label}`} className="sr-only" disabled={busy} onChange={upload} type="file" />
        </label>
      </div>
      <p className="mt-1 text-xs font-normal text-[#81796C]">{PHOTO_HINT}</p>
    </div>
  );
}

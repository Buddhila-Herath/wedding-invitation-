"use client";

import { compressSong, MAX_SONG_SOURCE_BYTES } from "@/components/admin/compress-song";
import { useState, type ChangeEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import PhotoField from "@/components/admin/PhotoField";
import { useEditorApi } from "@/components/admin/EditorApi";
import { adminFetch, type ApiResult } from "@/lib/api-client";
import { BUILT_IN_MUSIC, MAX_MUSIC_BYTES } from "@/lib/wedding/music";
import type { WeddingPageContent } from "@/lib/types";
import { useStatusToasts } from "@/components/ui/Toast";

const control = "mt-2 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal";
const small = "rounded-lg border border-[#E6E0D4] p-2 disabled:opacity-40";

export default function MediaFields({ value, onChange }: { value: WeddingPageContent; onChange: (content: WeddingPageContent) => void }) {
  const api = useEditorApi();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useStatusToasts(error);
  const { gallery, music } = value;
  const setPhotos = (photos: string[]) => onChange({ ...value, gallery: { ...gallery, photos } });
  const setMusic = (url: string) => onChange({ ...value, music: { url } });

  function move(index: number, step: -1 | 1) {
    const photos = [...gallery.photos];
    [photos[index], photos[index + step]] = [photos[index + step], photos[index]];
    setPhotos(photos);
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    if (file.size > MAX_SONG_SOURCE_BYTES) {
      setError(`This file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 30 MB.`);
      input.value = "";
      return;
    }
    setBusy(true);
    try {
      const body = await compressSong(file, MAX_MUSIC_BYTES);
      if (body.size > MAX_MUSIC_BYTES) throw new Error("This song is still over 4 MB after compressing. Choose a shorter one.");
      const response = await adminFetch(api.audio, { method: "POST", body });
      const result = await response.json() as ApiResult<{ url: string }>;
      if (!response.ok || !result.success) throw new Error(result.success ? "Unable to upload the song." : result.error);
      setMusic(result.data.url);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Unable to upload the song.");
    } finally {
      setBusy(false);
      input.value = "";
    }
  }

  return (
    <details className="rounded-xl border border-[#EEE9E0] bg-[#FCFBF8] p-4 sm:p-5">
      <summary className="cursor-pointer font-medium">Photo gallery and music</summary>
      <div className="mt-5 space-y-5">
        <label className="block text-sm font-medium">
          Gallery title
          <input className={control} maxLength={300} onChange={(event) => onChange({ ...value, gallery: { ...gallery, title: event.target.value } })} value={gallery.title} />
        </label>
        {gallery.photos.map((photo, index) => (
          <div className="rounded-lg border border-[#E6E0D4] p-3" key={index}>
            <PhotoField id={`gallery-${index}`} label={`Gallery photo ${index + 1}`} value={photo} onChange={(next) => setPhotos(gallery.photos.map((item, at) => (at === index ? next : item)))} />
            <div className="mt-2 flex gap-2">
              <button aria-label={`Move photo ${index + 1} up`} className={small} disabled={index === 0} onClick={() => move(index, -1)} type="button"><ArrowUp size={15} /></button>
              <button aria-label={`Move photo ${index + 1} down`} className={small} disabled={index === gallery.photos.length - 1} onClick={() => move(index, 1)} type="button"><ArrowDown size={15} /></button>
              <button aria-label={`Remove photo ${index + 1}`} className={`${small} text-red-700`} onClick={() => setPhotos(gallery.photos.filter((_, at) => at !== index))} type="button"><Trash2 size={15} /></button>
            </div>
          </div>
        ))}
        <button className="inline-flex items-center gap-2 rounded-lg border border-[#D9C99E] px-3 py-2 text-sm text-[#755B22] disabled:opacity-50" disabled={gallery.photos.length >= 12} onClick={() => setPhotos([...gallery.photos, ""])} type="button">
          <Plus size={15} /> Add gallery photo ({gallery.photos.length} of 12)
        </button>

        <div className="border-t border-[#EEE9E0] pt-5">
          <label className="block text-sm font-medium">
            Background music
            <select className={control} onChange={(event) => setMusic(event.target.value)} value={music.url}>
              <option value="">No music</option>
              <option value={BUILT_IN_MUSIC}>Built-in music box</option>
              {music.url && music.url !== BUILT_IN_MUSIC && <option value={music.url}>Your own song</option>}
            </select>
          </label>
          <label className="mt-3 block text-sm font-medium">
            {busy ? "Compressing and uploading..." : "Or upload your own song (MP3 or M4A, up to 30 MB and 8 minutes; made smaller for you)"}
            <input accept="audio/mpeg,audio/mp4,.mp3,.m4a" className="mt-2 block w-full text-sm font-normal" disabled={busy} onChange={(event) => void upload(event)} type="file" />
          </label>
          <p className="mt-2 text-xs text-[#81796C]">Only upload music you have permission to use. Guests hear it after tapping “Open invitation” or the music button.</p>
          {music.url && <audio className="mt-3 w-full" controls preload="none" src={music.url} />}
        </div>
      </div>
    </details>
  );
}

"use client";

import { useEditorApi } from "@/components/admin/EditorApi";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import PhotoField from "@/components/admin/PhotoField";
import { request } from "@/lib/api-client";
import type { WeddingPageContent } from "@/lib/types";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import TimePicker from "@/components/ui/TimePicker";

const control = "mt-2 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal";
const box = "rounded-xl border border-[#EEE9E0] bg-[#FCFBF8] p-4 sm:p-5";

type Props = { value: WeddingPageContent; onChange: (content: WeddingPageContent) => void; weddingId?: string };

export default function ExtrasFields({ value, onChange, weddingId }: Props) {
  const { schedule, wishes, gift } = value;
  const confirm = useConfirm();
  const api = useEditorApi();
  const [received, setReceived] = useState<{ id: string; name: string; message: string }[]>([]);
  const setItems = (items: WeddingPageContent["schedule"]["items"]) => onChange({ ...value, schedule: { ...schedule, items } });
  const setGift = (patch: Partial<WeddingPageContent["gift"]>) => onChange({ ...value, gift: { ...gift, ...patch } });

  useEffect(() => {
    if (!weddingId) return;
    const controller = new AbortController();
    request<{ wishes: { id: string; name: string; message: string }[] }>(`/api/wishes?wedding=${encodeURIComponent(weddingId)}`, { signal: controller.signal })
      .then((data) => setReceived(data.wishes))
      .catch(() => {});
    return () => controller.abort();
  }, [weddingId]);

  async function remove(id: string) {
    if (!(await confirm({ title: "Delete this wish?", message: "It will be removed from the wishes list.", confirmLabel: "Delete", tone: "danger" }))) return;
    await request(api.wish(id), { method: "DELETE" });
    setReceived((current) => current.filter((wish) => wish.id !== id));
  }

  return (
    <>
      <details className={box}>
        <summary className="cursor-pointer font-medium">Day schedule</summary>
        <div className="mt-5 space-y-3">
          <label className="block text-sm font-medium">Heading<input className={control} maxLength={300} onChange={(event) => onChange({ ...value, schedule: { ...schedule, title: event.target.value } })} value={schedule.title} /></label>
          {schedule.items.map((item, index) => (
            <div className="flex flex-wrap items-end gap-2" key={index}>
              <div className="text-sm font-medium">Time<TimePicker label={`Schedule item ${index + 1} time`} onChange={(time) => setItems(schedule.items.map((entry, at) => (at === index ? { ...entry, time } : entry)))} value={item.time} /></div>
              <label className="min-w-0 flex-1 text-sm font-medium">What happens<input className={control} maxLength={300} onChange={(event) => setItems(schedule.items.map((entry, at) => (at === index ? { ...entry, label: event.target.value } : entry)))} value={item.label} /></label>
              <button aria-label={`Remove schedule item ${index + 1}`} className="rounded-lg border border-red-200 p-3 text-red-700" onClick={() => setItems(schedule.items.filter((_, at) => at !== index))} type="button"><Trash2 size={15} /></button>
            </div>
          ))}
          <button className="inline-flex items-center gap-2 rounded-lg border border-[#D9C99E] px-3 py-2 text-sm text-[#755B22] disabled:opacity-50" disabled={schedule.items.length >= 15} onClick={() => setItems([...schedule.items, { time: "", label: "" }])} type="button"><Plus size={15} /> Add schedule item</button>
        </div>
      </details>

      <details className={box}>
        <summary className="cursor-pointer font-medium">Guest wishes</summary>
        <div className="mt-5 space-y-3">
          <label className="flex items-center gap-3 text-sm font-medium">
            <input checked={wishes.enabled} className="h-5 w-5" onChange={(event) => onChange({ ...value, wishes: { ...wishes, enabled: event.target.checked } })} type="checkbox" />
            Let guests leave wishes (everyone who opens the site can read them)
          </label>
          <label className="block text-sm font-medium">Heading<input className={control} maxLength={300} onChange={(event) => onChange({ ...value, wishes: { ...wishes, title: event.target.value } })} value={wishes.title} /></label>
          {received.map((wish) => (
            <div className="flex items-start justify-between gap-3 rounded-lg border border-[#E6E0D4] bg-white p-3 text-sm" key={wish.id}>
              <p><strong>{wish.name}:</strong> {wish.message}</p>
              <button aria-label={`Delete wish from ${wish.name}`} className="shrink-0 rounded-lg border border-red-200 p-2 text-red-700" onClick={() => void remove(wish.id)} type="button"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      </details>

      <details className={box}>
        <summary className="cursor-pointer font-medium">Gift box</summary>
        <div className="mt-5 space-y-3">
          <p className="text-xs text-[#81796C]">Shown only when you add a QR code or details. Anyone with the site link can see it, so check them carefully.</p>
          <label className="block text-sm font-medium">Heading<input className={control} maxLength={300} onChange={(event) => setGift({ title: event.target.value })} value={gift.title} /></label>
          <label className="block text-sm font-medium">Note to guests<input className={control} maxLength={300} onChange={(event) => setGift({ note: event.target.value })} value={gift.note} /></label>
          <label className="block text-sm font-medium">Gift details<textarea className={`${control} min-h-24`} maxLength={2000} onChange={(event) => setGift({ details: event.target.value })} value={gift.details} /></label>
          <PhotoField id="gift-qr" label="Gift QR code image" value={gift.qrImageUrl} onChange={(qrImageUrl) => setGift({ qrImageUrl })} />
        </div>
      </details>
    </>
  );
}

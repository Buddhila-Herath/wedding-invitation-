"use client";

import { useEffect, useState } from "react";
import { request } from "@/lib/api-client";
import { renderWhatsAppMessage, WHATSAPP_PLACEHOLDERS, type WhatsAppKind } from "@/lib/i18n/whatsapp";
import { useToast } from "@/components/ui/Toast";

type Loaded = {
  invitation: string; reminder: string;
  inherited: Record<WhatsAppKind, string>;
  site: Record<string, string | undefined>;
};

const LABEL: Record<WhatsAppKind, string> = { invitation: "Invitation message", reminder: "Reminder message" };

/** The owner's own wording for the WhatsApp messages sent to their guests. Empty = the platform's wording. */
export default function WhatsAppWording({ url }: { url: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [text, setText] = useState<Record<WhatsAppKind, string>>({ invitation: "", reminder: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || data) return;
    request<Loaded>(url)
      .then((loaded) => { setData(loaded); setText({ invitation: loaded.invitation, reminder: loaded.reminder }); })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Unable to load the WhatsApp wording."));
  }, [open, data, url, toast]);

  async function save() {
    setSaving(true);
    try {
      await request(url, { method: "PUT", body: JSON.stringify(text) });
      toast.success("Your WhatsApp wording is saved. It is used for messages queued from now on.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save the wording.");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return <button className="mt-3 text-sm underline" onClick={() => setOpen(true)} type="button">Edit my WhatsApp message wording</button>;
  }
  if (!data) return <p className="mt-3 text-sm text-[#6F675B]">Loading…</p>;

  const preview = (kind: WhatsAppKind) => {
    try {
      return renderWhatsAppMessage({ kind, site: data.site, guest: { guestType: "individual", primaryGuestName: "Sandun" }, link: "https://your-site.com/invite/…", couple: text[kind] });
    } catch {
      return data.inherited[kind];
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-[#E6E0D4] bg-white p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-lg">Your WhatsApp wording</h3>
        <button className="text-sm underline" onClick={() => setOpen(false)} type="button">Close</button>
      </div>
      <p className="mt-1 text-xs text-[#6F675B]">Write how your messages sound. Leave a box empty to use the standard wording. Use {WHATSAPP_PLACEHOLDERS.map((name) => `{${name}}`).join(", ")}; {"{link}"} is required.</p>
      {(["invitation", "reminder"] as const).map((kind) => (
        <div className="mt-3" key={kind}>
          <label className="text-sm font-medium" htmlFor={`my-wa-${kind}`}>{LABEL[kind]}</label>
          <textarea className="mt-1 min-h-28 w-full rounded-lg border border-[#E6E0D4] px-3 py-2 text-sm" id={`my-wa-${kind}`} maxLength={800} onChange={(event) => setText((current) => ({ ...current, [kind]: event.target.value }))} placeholder={data.inherited[kind]} value={text[kind]} />
          <p className="mt-1 text-xs text-[#6F675B]">Preview{text[kind].trim() ? "" : " (standard wording)"}</p>
          <pre aria-label={`${LABEL[kind]} preview`} className="mt-1 whitespace-pre-wrap rounded-xl bg-[#DCF8C6] p-3 font-sans text-sm">{preview(kind)}</pre>
        </div>
      ))}
      <button className="mt-4 rounded-full bg-[#302B22] px-5 py-2 text-sm text-white disabled:opacity-50" disabled={saving} onClick={() => void save()} type="button">{saving ? "Saving…" : "Save my wording"}</button>
    </div>
  );
}

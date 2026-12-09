"use client";

import { useState } from "react";
import { Check, Eye, Palette } from "lucide-react";
import { request } from "@/lib/api-client";
import type { WeddingTemplateDefinition } from "@/lib/types";
import { useConfirm } from "@/components/ui/ConfirmDialog";

/** The couple previews the designs and picks the one their guests will see. */
export default function CoupleTemplates({ api, current, onChosen }: { api: string; current: string; onChosen: () => void }) {
  const confirm = useConfirm();
  const [templates, setTemplates] = useState<WeddingTemplateDefinition[] | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function toggle() {
    setOpen(!open);
    if (templates) return;
    try {
      setTemplates((await request<{ templates: WeddingTemplateDefinition[] }>("/api/templates")).templates);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load templates.");
    }
  }

  async function choose(template: WeddingTemplateDefinition) {
    if (!(await confirm({ title: `Use “${template.name}”?`, message: "Colours and animations change to this design. Your wording and photos stay.", confirmLabel: "Use this design" }))) return;
    setSaving(true);
    setMessage("");
    try {
      await request(api, { method: "PATCH", body: JSON.stringify({ templateId: template.id }) });
      setMessage(`Your guests now see “${template.name}”.`);
      onChosen();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to change the template.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E8E1D4] bg-white p-4">
      <button aria-expanded={open} className="flex w-full items-center gap-2 text-left font-serif text-xl" onClick={() => void toggle()} type="button">
        <Palette aria-hidden="true" size={18} /> Invitation design
        <span className="ml-auto font-sans text-xs underline">{open ? "Close" : "Change"}</span>
      </button>
      {message && <p className="mt-2 text-sm" role="status">{message}</p>}
      {open && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {!templates && <li className="text-sm text-[#81796C]">Loading designs...</li>}
          {templates?.map((template) => (
            <li className={`rounded-xl border p-3 ${template.id === current ? "border-[#302B22] bg-[#FBF8EF]" : "border-[#EEE9E0]"}`} key={template.id}>
              <p className="text-sm font-medium">{template.name}</p>
              <p className="mt-1 text-xs text-[#81796C]">{template.description}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <a className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#E6E0D4] px-3" href={`/templates/${encodeURIComponent(template.id)}`} rel="noreferrer" target="_blank"><Eye aria-hidden="true" size={13} /> Preview</a>
                {template.id === current
                  ? <span className="inline-flex min-h-10 items-center gap-1 px-2 font-medium text-emerald-700"><Check aria-hidden="true" size={13} /> Selected</span>
                  : <button className="min-h-10 rounded-lg bg-[#302B22] px-3 text-white disabled:opacity-60" disabled={saving} onClick={() => void choose(template)} type="button">Use this</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

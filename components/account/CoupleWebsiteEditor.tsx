"use client";

import { useEffect, useState, type FormEvent } from "react";
import WeddingDetailsForm from "@/components/admin/WeddingDetailsForm";
import { COUPLE_EDITOR_API, EditorApiProvider } from "@/components/admin/EditorApi";
import { useToast } from "@/components/ui/Toast";
import { request } from "@/lib/api-client";
import type { WeddingInfo, WeddingTemplateDefinition } from "@/lib/types";
import { editableSite } from "@/lib/wedding/events";

/** The couple edits their own website with the same editor the admin uses, limited to their purchased template. */
export default function CoupleWebsiteEditor() {
  const toast = useToast();
  const [wedding, setWedding] = useState<WeddingInfo | null>(null);
  const [templates, setTemplates] = useState<WeddingTemplateDefinition[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  /** What was last loaded or saved, to tell whether there are unsaved edits. */
  const [saved, setSaved] = useState("");
  const dirty = wedding !== null && JSON.stringify(wedding) !== saved;

  // Leaving with unsaved edits asks first, so a closed tab or a refresh cannot silently lose them.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      request<{ wedding: WeddingInfo }>("/api/couple/me/wedding", { signal: controller.signal }),
      request<{ templates: WeddingTemplateDefinition[] }>("/api/templates", { signal: controller.signal }),
    ]).then(async ([weddingData, templateData]) => {
      let list = templateData.templates;
      const own = weddingData.wedding.templateId;
      // A template hidden after purchase is not in the public list; the owner may still load it.
      if (own && !list.some((template) => template.id === own)) {
        const mine = await request<{ template: WeddingTemplateDefinition }>(`/api/templates/${encodeURIComponent(own)}`, { signal: controller.signal }).catch(() => null);
        if (mine) list = [mine.template, ...list];
      }
      setWedding(weddingData.wedding);
      setSaved(JSON.stringify(weddingData.wedding));
      setTemplates(list);
    }).catch((loadError: unknown) => {
      if (loadError instanceof Error && loadError.name === "AbortError") return;
      setError(loadError instanceof Error ? loadError.message : "Unable to load your website.");
    });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wedding) return;
    setSaving(true);
    try {
      const data = await request<{ wedding: WeddingInfo }>("/api/couple/me/wedding", { method: "PUT", body: JSON.stringify(editableSite(wedding)) });
      setWedding(data.wedding);
      setSaved(JSON.stringify(data.wedding));
      toast.success("Your website is saved.");
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "Unable to save your website.");
    } finally {
      setSaving(false);
    }
  }

  if (error) return <p className="py-6 text-center text-sm text-red-700" role="alert">{error}</p>;
  if (!wedding) return <p className="py-6 text-center text-sm text-[#70695D]">Loading your website...</p>;
  return (
    <EditorApiProvider value={COUPLE_EDITOR_API}>
      <p aria-live="polite" className={`mb-3 rounded-xl px-4 py-2 text-sm ${dirty ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`} role="status">{dirty ? "You have unsaved changes. Choose Save below to keep them." : "All changes saved. Guests see your latest version; there is nothing else to publish."}</p>
      <WeddingDetailsForm hasWedding onSubmit={save} saving={saving} setWedding={setWedding} templates={templates} wedding={wedding} />
    </EditorApiProvider>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import WeddingDetailsForm from "@/components/admin/WeddingDetailsForm";
import { COUPLE_EDITOR_API, EditorApiProvider } from "@/components/admin/EditorApi";
import { useToast } from "@/components/ui/Toast";
import { request } from "@/lib/api-client";
import type { WeddingInfo, WeddingTemplateDefinition } from "@/lib/types";

/** The couple edits their own website with the same editor the admin uses, limited to their purchased template. */
export default function CoupleWebsiteEditor() {
  const toast = useToast();
  const [wedding, setWedding] = useState<WeddingInfo | null>(null);
  const [templates, setTemplates] = useState<WeddingTemplateDefinition[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      request<{ wedding: WeddingInfo }>("/api/couple/me/wedding", { signal: controller.signal }),
      request<{ templates: WeddingTemplateDefinition[] }>("/api/templates", { signal: controller.signal }),
    ]).then(([weddingData, templateData]) => {
      setWedding(weddingData.wedding);
      setTemplates(templateData.templates);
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
      const data = await request<{ wedding: WeddingInfo }>("/api/couple/me/wedding", { method: "PUT", body: JSON.stringify(wedding) });
      setWedding(data.wedding);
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
      <WeddingDetailsForm hasWedding onSubmit={save} saving={saving} setWedding={setWedding} templates={templates} wedding={wedding} />
    </EditorApiProvider>
  );
}

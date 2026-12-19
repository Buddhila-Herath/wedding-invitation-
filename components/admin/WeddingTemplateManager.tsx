"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import StyleFields from "@/components/admin/StyleFields";
import PhotoField from "@/components/admin/PhotoField";
import { CATEGORY_LABELS, defaultInviteMessage, EVENT_CATEGORIES, EVENT_TYPE_INFO, EVENT_TYPES, eventTypeName, isWedding, type EventCategory, type EventType } from "@/lib/wedding/events";
import { DEFAULT_WEDDING_TEMPLATES } from "@/lib/wedding/default-templates";
import { request } from "@/lib/api-client";
import type { WeddingSectionId, WeddingTemplateDefinition, WeddingTheme } from "@/lib/types";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useStatusToasts } from "@/components/ui/Toast";

const weddingSectionLabels: Record<WeddingSectionId, string> = {
  hero: "Hero",
  couple: "Couple / host profiles",
  story: "Our story",
  countdown: "Countdown",
  details: "Wedding details",
  invitation: "Invitation",
};
const eventSectionLabels: Record<WeddingSectionId, string> = {
  hero: "Hero",
  couple: "Host",
  story: "About / story",
  countdown: "Countdown",
  details: "Event details",
  invitation: "Invitation",
};
const availableSections = Object.keys(weddingSectionLabels) as WeddingSectionId[];

function makeId(name: string) {
  return name.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

export default function WeddingTemplateManager() {
  const confirm = useConfirm();
  const [templates, setTemplates] = useState<WeddingTemplateDefinition[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState<WeddingTemplateDefinition | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useStatusToasts(error, notice);

  async function loadTemplates() {
    const data = await request<{ templates: WeddingTemplateDefinition[] }>("/api/admin/templates");
    setTemplates(data.templates);
    if (!selectedId && data.templates.length) {
      setSelectedId(data.templates[0].id);
      setDraft(data.templates[0]);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void request<{ templates: WeddingTemplateDefinition[] }>("/api/admin/templates", { signal: controller.signal })
      .then(({ templates: loaded }) => {
        setTemplates(loaded);
        if (loaded.length) {
          setSelectedId(loaded[0].id);
          setDraft(loaded[0]);
        }
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load templates.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  function chooseTemplate(id: string) {
    const selected = templates.find((template) => template.id === id);
    if (!selected) return;
    setSelectedId(id);
    setDraft({ ...selected, sections: [...selected.sections] });
    setIsNew(false);
    setError("");
    setNotice("");
  }

  function startNew() {
    setDraft({ id: "", name: "", description: "", theme: "classic", sections: ["hero", "couple", "details", "invitation"], category: "wedding", eventType: "wedding", isPublic: true, price: 0 });
    setSelectedId("");
    setIsNew(true);
    setError("");
    setNotice("");
  }

  /** A new template that starts from the selected one, e.g. to adapt a design for a custom request. */
  function copyTemplate() {
    if (!draft) return;
    const { activeSites: _sites, ownerCoupleId: _owner, ...rest } = draft;
    void _sites; void _owner;
    setDraft({ ...rest, id: "", name: `${draft.name} copy`, sections: [...draft.sections] });
    setSelectedId("");
    setIsNew(true);
    setNotice("Change the name and design, then save.");
  }

  async function saveTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    setSaving(true);
    setError("");
    setNotice("");
    const payload = { ...draft, id: isNew ? makeId(draft.name) : draft.id };
    try {
      if (!payload.id) throw new Error("Enter a template name that includes letters or numbers.");
      const result = await request<{ template: WeddingTemplateDefinition }>(
        isNew ? "/api/admin/templates" : `/api/admin/templates/${encodeURIComponent(payload.id)}`,
        { method: isNew ? "POST" : "PUT", body: JSON.stringify(payload) },
      );
      await loadTemplates();
      setSelectedId(result.template.id);
      setDraft(result.template);
      setIsNew(false);
      setNotice("Template saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save template.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteTemplate() {
    if (!draft || isNew) return;
    if (!(await confirm({ title: "Delete this template?", message: `The template "${draft.name}" will be deleted.`, confirmLabel: "Delete", tone: "danger" }))) return;
    setError("");
    setNotice("");
    try {
      await request<null>(`/api/admin/templates/${encodeURIComponent(draft.id)}`, { method: "DELETE" });
      await loadTemplates();
      setDraft(null);
      setSelectedId("");
      setNotice("Template deleted.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete template.");
    }
  }

  const sectionLabels = draft && !isWedding(draft) ? eventSectionLabels : weddingSectionLabels;

  /** Picking an event type also suggests its usual category; the admin can still change it. */
  function setEventType(eventType: EventType) {
    if (!draft) return;
    setDraft({ ...draft, eventType, category: EVENT_TYPE_INFO[eventType].category });
  }

  function moveSection(index: number, direction: -1 | 1) {
    if (!draft) return;
    const destination = index + direction;
    if (destination < 0 || destination >= draft.sections.length) return;
    const sections = [...draft.sections];
    [sections[index], sections[destination]] = [sections[destination], sections[index]];
    setDraft({ ...draft, sections });
  }

  function addSection(section: WeddingSectionId) {
    if (!draft || draft.sections.includes(section)) return;
    setDraft({ ...draft, sections: [...draft.sections, section] });
  }

  function removeSection(section: WeddingSectionId) {
    if (!draft) return;
    setDraft({ ...draft, sections: draft.sections.filter((item) => item !== section) });
  }

  return (
    <main className="min-h-screen bg-[#F7F4EE] text-[#29251F]">
      <header className="border-b border-[#E8E1D4] bg-[#FCFBF8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <p className="font-serif text-xl">Template library</p>
            <p className="text-xs text-[#6F675B]">Compose invitation pages from reusable sections</p>
          </div>
          <Link className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] px-4 py-2 text-sm hover:bg-white" href="/admin/weddings">
            <ArrowLeft size={15} aria-hidden="true" /> Invitation sites
          </Link>
          <Link className="rounded-full border border-[#E6E0D4] px-4 py-2 text-sm hover:bg-white" href="/templates" target="_blank">
            View gallery
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div className="mb-7">
          <h1 className="font-serif text-3xl sm:text-4xl">Manage invitation templates</h1>
          <p className="mt-2 max-w-3xl text-sm text-[#70695D]">
            Set what kind of event each template is for, its price and visibility, then reorder its page sections and choose a visual style. Templates are reusable starting points; each customer’s wording and images remain separately editable.
          </p>
        </div>
        {loading ? <p className="rounded-xl bg-white p-8 text-center text-sm text-[#6F675B]">Loading templates...</p> : (
          <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            <aside className="space-y-3">
              <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#302B22] px-4 py-3 text-sm text-white" onClick={startNew} type="button">
                <Plus size={16} aria-hidden="true" /> Create template
              </button>
              {draft && !isNew && <button className="w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 text-sm" onClick={copyTemplate} type="button">Copy selected template</button>}
              {templates.map((template) => (
                <button className={`block w-full rounded-xl border p-4 text-left ${selectedId === template.id ? "border-[#A88739] bg-[#FBF8EF]" : "border-[#E8E1D4] bg-white"}`} key={template.id} onClick={() => chooseTemplate(template.id)} type="button">
                  <span className="block font-medium">{template.name}{template.isPublic === false && <span className="ml-2 rounded-full bg-[#F1ECE2] px-2 py-0.5 text-[10px] uppercase tracking-wide text-[#6F675B]">Hidden</span>}</span>
                  <span className="mt-1 block text-xs text-[#6F675B]">{CATEGORY_LABELS[template.category ?? "wedding"]} · {eventTypeName(template)} · {template.activeSites ?? 0} active {template.activeSites === 1 ? "site" : "sites"}</span>
                </button>
              ))}
            </aside>

            {draft && (
              <form className="space-y-5 rounded-2xl border border-[#E8E1D4] bg-white p-5 sm:p-7" onSubmit={saveTemplate}>
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="text-sm font-medium">
                    Template name
                    <input className="mt-2 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" maxLength={100} onChange={(event) => setDraft({ ...draft, name: event.target.value, id: isNew ? makeId(event.target.value) : draft.id })} required value={draft.name} />
                  </label>
                  <label className="text-sm font-medium">
                    Visual style
                    <select className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal" onChange={(event) => setDraft({ ...draft, theme: event.target.value as WeddingTheme })} value={draft.theme}>
                      <option value="classic">Classic Gold</option>
                      <option value="rose">Rose Garden</option>
                      <option value="garden">Garden Editorial (reduced motion)</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Price (0 = free)
                    <input className="mt-2 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" inputMode="decimal" min={0} onChange={(event) => setDraft({ ...draft, price: Math.max(0, Number(event.target.value) || 0) })} step="any" type="number" value={draft.price ?? 0} />
                  </label>
                  <label className="text-sm font-medium">
                    Event type
                    <select className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal" onChange={(event) => setEventType(event.target.value as EventType)} value={draft.eventType ?? "wedding"}>
                      {EVENT_TYPES.map((type) => <option key={type} value={type}>{type === "other" ? "Other (use your own name below)" : EVENT_TYPE_INFO[type].label}</option>)}
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Category
                    <select className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal" onChange={(event) => setDraft({ ...draft, category: event.target.value as EventCategory })} value={draft.category ?? "wedding"}>
                      {EVENT_CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>)}
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Event name shown to customers (optional)
                    <input className="mt-2 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" maxLength={60} onChange={(event) => setDraft({ ...draft, eventLabel: event.target.value })} placeholder={draft.eventType === "other" ? "e.g. Client Appreciation Dinner" : EVENT_TYPE_INFO[draft.eventType ?? "wedding"].label} value={draft.eventLabel ?? ""} />
                  </label>
                  <label className="text-sm font-medium">
                    Design style label (optional)
                    <input className="mt-2 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" list="template-styles" maxLength={40} onChange={(event) => setDraft({ ...draft, styleTag: event.target.value })} placeholder="e.g. Floral, Modern" value={draft.styleTag ?? ""} />
                    <datalist id="template-styles">
                      {[...new Set(templates.map((template) => template.styleTag).filter(Boolean))].map((tag) => <option key={tag} value={tag} />)}
                    </datalist>
                  </label>
                  <label className="flex items-center gap-3 self-end rounded-xl border border-[#E6E0D4] px-4 py-3 text-sm font-medium">
                    <input checked={draft.isPublic !== false} onChange={(event) => setDraft({ ...draft, isPublic: event.target.checked })} type="checkbox" />
                    <span>Public: shown in the gallery and for sale<span className="block text-xs font-normal text-[#6F675B]">Hiding it stops new sales only. Sites already using it keep working.</span></span>
                  </label>
                  <label className="text-sm font-medium md:col-span-2">
                    Description
                    <textarea className="mt-2 min-h-20 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" maxLength={500} onChange={(event) => setDraft({ ...draft, description: event.target.value })} value={draft.description} />
                  </label>
                  <div className="md:col-span-2">
                    <PhotoField id="template-preview-image" label="Preview image (optional; a drawn sample is used otherwise)" onChange={(previewImageUrl) => setDraft({ ...draft, previewImageUrl })} value={draft.previewImageUrl ?? ""} />
                  </div>
                  <label className="text-sm font-medium md:col-span-2">
                    Default invitation wording
                    <textarea className="mt-2 min-h-20 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" maxLength={500} onChange={(event) => setDraft({ ...draft, inviteMessage: event.target.value })} placeholder={isWedding(draft) ? "Leave empty for the classic wedding wording" : defaultInviteMessage(draft)} value={draft.inviteMessage ?? ""} />
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-xs font-normal text-[#6F675B]">
                      Placeholders: {"{guestName} {groomName} {brideName} {hostName} {eventTitle} {organizationName}"}. Customers can edit it.
                      <button className="rounded-full border border-[#E6E0D4] px-3 py-1" onClick={() => setDraft({ ...draft, inviteMessage: defaultInviteMessage(draft) })} type="button">Use default for this event type</button>
                    </span>
                  </label>
                </div>

                <StyleFields value={draft.style ?? {}} onChange={(style) => setDraft({ ...draft, style })} />

                <section>
                  <div className="mb-3 flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-serif text-xl">Page sections</h2>
                      <p className="mt-1 text-xs text-[#6F675B]">Drag-free controls keep templates consistent and mobile-safe.</p>
                    </div>
                  </div>
                  <ol className="space-y-2">
                    {draft.sections.map((section, index) => (
                      <li className="flex items-center justify-between gap-3 rounded-xl border border-[#EEE9E0] bg-[#FCFBF8] p-3" key={section}>
                        <span className="font-medium">{index + 1}. {sectionLabels[section]}</span>
                        <div className="flex gap-1">
                          <button aria-label={`Move ${sectionLabels[section]} up`} className="rounded-md border border-[#E6E0D4] p-2 disabled:opacity-40" disabled={index === 0} onClick={() => moveSection(index, -1)} type="button"><ArrowUp size={15} /></button>
                          <button aria-label={`Move ${sectionLabels[section]} down`} className="rounded-md border border-[#E6E0D4] p-2 disabled:opacity-40" disabled={index === draft.sections.length - 1} onClick={() => moveSection(index, 1)} type="button"><ArrowDown size={15} /></button>
                          <button aria-label={`Remove ${sectionLabels[section]}`} className="rounded-md border border-red-100 p-2 text-red-700 disabled:opacity-40" disabled={draft.sections.length <= 1} onClick={() => removeSection(section)} type="button"><Trash2 size={15} /></button>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <label className="mt-3 block text-sm font-medium">
                    Add a section
                    <select className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal" onChange={(event) => { if (event.target.value) addSection(event.target.value as WeddingSectionId); event.target.value = ""; }} value="">
                      <option value="">Choose an available section</option>
                      {availableSections.filter((section) => !draft.sections.includes(section)).map((section) => (
                        <option key={section} value={section}>{sectionLabels[section]}</option>
                      ))}
                    </select>
                  </label>
                </section>

                <div className="flex flex-wrap justify-between gap-3 border-t border-[#EEE9E0] pt-5">
                  <div className="flex gap-2">
                    {!isNew && !DEFAULT_WEDDING_TEMPLATES.some((template) => template.id === draft.id) && (
                      <button className="inline-flex items-center gap-2 rounded-full border border-red-200 px-4 py-2 text-sm text-red-700" onClick={() => void deleteTemplate()} type="button">
                        <Trash2 size={15} aria-hidden="true" /> Delete
                      </button>
                    )}
                    {!isNew && (
                      <Link className="rounded-full border border-[#E6E0D4] px-4 py-2 text-sm" href={`/templates/${encodeURIComponent(draft.id)}`} target="_blank">Preview</Link>
                    )}
                  </div>
                  <button className="inline-flex items-center gap-2 rounded-full bg-[#302B22] px-5 py-2.5 text-sm text-white disabled:opacity-60" disabled={saving} type="submit">
                    <Save size={15} aria-hidden="true" /> {saving ? "Saving..." : "Save template"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

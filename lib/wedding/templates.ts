import { DEFAULT_WEDDING_TEMPLATES } from "@/lib/wedding/default-templates";
import { normalizeTemplate } from "@/lib/wedding/events";
import { cleanStoredStyle } from "@/lib/wedding/openings";
import { connectToDatabase } from "@/lib/server/mongodb";
import type { WeddingTemplateDefinition } from "@/lib/types";
import WeddingTemplate from "@/models/WeddingTemplate";

const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Every template, hidden ones included: built-ins first, overridden by what the admin saved. */
export async function listWeddingTemplates(): Promise<WeddingTemplateDefinition[]> {
  await connectToDatabase();
  const saved = await WeddingTemplate.find().lean<Record<string, unknown>[]>();
  const templates = new Map(DEFAULT_WEDDING_TEMPLATES.map((template) => [template.id, normalizeTemplate(template) as WeddingTemplateDefinition]));

  for (const template of saved) {
    const id = String(template._id);
    const builtIn = templates.get(id);
    const fixed = normalizeTemplate({
      category: template.category || builtIn?.category,
      eventType: template.eventType || builtIn?.eventType,
      styleTag: text(template.styleTag) || builtIn?.styleTag,
      isPublic: template.isPublic,
    });
    templates.set(id, {
      id,
      name: text(template.name),
      description: text(template.description),
      theme: template.theme as WeddingTemplateDefinition["theme"],
      sections: template.sections as WeddingTemplateDefinition["sections"],
      // An unknown opening id from an old record is dropped, not shown and not fatal.
      style: cleanStoredStyle((template.style as WeddingTemplateDefinition["style"]) ?? {}),
      category: fixed.category,
      eventType: fixed.eventType,
      eventLabel: text(template.eventLabel),
      styleTag: text(fixed.styleTag),
      isPublic: fixed.isPublic,
      ...(template.ownerCoupleId ? { ownerCoupleId: String(template.ownerCoupleId) } : {}),
      previewImageUrl: text(template.previewImageUrl),
      // A saved built-in without its own wording keeps the built-in's.
      inviteMessage: text(template.inviteMessage) || builtIn?.inviteMessage || "",
      // A deliberate price (0 included) wins; a saved record without one keeps the built-in price.
      price: typeof template.price === "number" ? template.price : builtIn?.price ?? 0,
    });
  }

  return [...templates.values()];
}

/** Templates anyone may see and buy. Hidden ones stay usable by the sites already on them. */
export async function listPublicTemplates(): Promise<WeddingTemplateDefinition[]> {
  return (await listWeddingTemplates()).filter((template) => template.isPublic !== false && !template.ownerCoupleId);
}

/** Any template by id, hidden or not: approval, editing and rendering of existing sites need it. */
export async function findWeddingTemplate(id: string): Promise<WeddingTemplateDefinition | null> {
  const templates = await listWeddingTemplates();
  return templates.find((template) => template.id === id) ?? null;
}

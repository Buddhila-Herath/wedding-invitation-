import { normalizeTemplate } from "@/lib/wedding/events";
import type { WeddingTemplateInput } from "@/lib/validations/template";
import type { WeddingTemplateDefinition } from "@/lib/types";
import Wedding from "@/models/Wedding";

/**
 * Brings an incoming template body up to date before it is validated: a legacy style label sent
 * as the category ("Floral") moves to styleTag, so editing an old template never fails validation.
 */
export function normalizeTemplateBody(body: unknown) {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return body;
  const { activeSites: _activeSites, ownerCoupleId: _owner, ...rest } = body as Record<string, unknown>;
  void _activeSites; void _owner;
  return normalizeTemplate(rest);
}

/** The stored fields of a validated template. */
export function templateFields(data: WeddingTemplateInput) {
  return {
    name: data.name,
    description: data.description,
    theme: data.theme,
    sections: data.sections,
    style: data.style ?? {},
    category: data.category ?? "wedding",
    eventType: data.eventType ?? "wedding",
    eventLabel: data.eventLabel ?? "",
    styleTag: data.styleTag ?? "",
    isPublic: data.isPublic ?? true,
    previewImageUrl: data.previewImageUrl ?? "",
    inviteMessage: data.inviteMessage ?? "",
    price: data.price ?? 0,
  };
}

export function templateView(template: Record<string, unknown>): WeddingTemplateDefinition {
  const fixed = normalizeTemplate(template as { category?: unknown; eventType?: unknown; styleTag?: unknown; isPublic?: unknown });
  return {
    id: String(template._id ?? template.id),
    name: String(template.name ?? ""),
    description: String(template.description ?? ""),
    theme: template.theme as WeddingTemplateDefinition["theme"],
    sections: template.sections as WeddingTemplateDefinition["sections"],
    style: (template.style as WeddingTemplateDefinition["style"]) ?? {},
    category: fixed.category,
    eventType: fixed.eventType,
    eventLabel: String(template.eventLabel ?? ""),
    styleTag: String(fixed.styleTag ?? ""),
    isPublic: fixed.isPublic,
    previewImageUrl: String(template.previewImageUrl ?? ""),
    inviteMessage: String(template.inviteMessage ?? ""),
    price: typeof template.price === "number" ? template.price : 0,
  };
}

/** How many live sites use each template (missing status = made before accounts, so live). */
export async function activeSiteCounts() {
  const rows = await Wedding.aggregate<{ _id: string | null; count: number }>([
    { $match: { accessStatus: { $nin: ["draft", "payment_pending", "suspended"] } } },
    { $group: { _id: { $ifNull: ["$templateId", "classic-gold"] }, count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

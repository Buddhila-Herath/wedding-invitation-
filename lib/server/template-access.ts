import { getAuthenticatedAdmin } from "@/lib/server/auth";
import { findOwnedWedding, getAuthenticatedCouple } from "@/lib/server/couple-auth";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import type { WeddingTemplateDefinition } from "@/lib/types";

/** May this visitor preview a hidden template? Only the admin, or an account whose own site already uses it. */
async function canSeeHidden(templateId: string) {
  if (await getAuthenticatedAdmin()) return true;
  const couple = await getAuthenticatedCouple();
  if (!couple) return false;
  return (await findOwnedWedding(couple))?.templateId === templateId;
}

/**
 * The template this visitor may preview, or null (shown as "not found").
 * Unknown ids are null; hidden templates stop new sales only, so the admin and the sites already on one still see it.
 */
export async function findViewableTemplate(id: string): Promise<WeddingTemplateDefinition | null> {
  const template = await findWeddingTemplate(id);
  if (!template) return null;
  if (template.ownerCoupleId) {
    // Made for one account: only that account and the admin, whatever "public" says.
    if (await getAuthenticatedAdmin()) return template;
    return (await getAuthenticatedCouple())?._id === template.ownerCoupleId ? template : null;
  }
  if (template.isPublic === false && !await canSeeHidden(template.id)) return null;
  return template;
}

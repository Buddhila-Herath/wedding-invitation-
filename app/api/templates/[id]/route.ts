import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/server/auth";
import { findOwnedWedding, getAuthenticatedCouple } from "@/lib/server/couple-auth";
import { jsonError } from "@/lib/server/http";
import { findWeddingTemplate } from "@/lib/wedding/templates";

type RouteContext = { params: Promise<{ id: string }> };

/** May this visitor preview a hidden template? Only the admin, or an account whose own site already uses it. */
async function canSeeHidden(templateId: string) {
  if (await getAuthenticatedAdmin()) return true;
  const couple = await getAuthenticatedCouple();
  if (!couple) return false;
  return (await findOwnedWedding(couple))?.templateId === templateId;
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const template = await findWeddingTemplate(id);
    if (!template) return jsonError("Template not found.", 404);
    // Hiding a template stops new sales only: people already on it can still preview it.
    if (template.isPublic === false && !await canSeeHidden(template.id)) return jsonError("Template not found.", 404);
    return NextResponse.json({ success: true, data: { template } }, {
      headers: { "Cache-Control": template.isPublic === false ? "private, no-store" : "no-store" },
    });
  } catch (error) {
    console.error("Loading wedding template failed:", error);
    return jsonError("Unable to load template.", 500);
  }
}

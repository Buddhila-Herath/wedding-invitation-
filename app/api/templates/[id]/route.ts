import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/http";
import { allowRequest } from "@/lib/server/rate-limit";
import { findViewableTemplate } from "@/lib/server/template-access";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    if (!await allowRequest("site-read", 600, 60_000)) return jsonError("Too many requests. Try again in a minute.", 429);
    // Unknown, or hidden from this visitor: the same answer, so hidden ids cannot be probed.
    const template = await findViewableTemplate(id);
    if (!template) return jsonError("Template not found.", 404);
    const { ownerCoupleId, ...shown } = template;
    return NextResponse.json({ success: true, data: { template: shown } }, {
      headers: { "Cache-Control": template.isPublic === false || ownerCoupleId ? "private, no-store" : "no-store" },
    });
  } catch (error) {
    console.error("Loading wedding template failed:", error);
    return jsonError("Unable to load template.", 500);
  }
}

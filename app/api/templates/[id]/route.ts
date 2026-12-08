import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/http";
import { findWeddingTemplate } from "@/lib/wedding/templates";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const template = await findWeddingTemplate(id);
    if (!template) return jsonError("Template not found.", 404);
    return NextResponse.json({ success: true, data: { template } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Loading wedding template failed:", error);
    return jsonError("Unable to load template.", 500);
  }
}

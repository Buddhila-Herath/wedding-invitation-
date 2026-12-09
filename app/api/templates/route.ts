import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/http";
import { listWeddingTemplates } from "@/lib/wedding/templates";

export async function GET() {
  try {
    return NextResponse.json({ success: true, data: { templates: await listWeddingTemplates() } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Listing public templates failed:", error);
    return jsonError("Unable to load templates.", 500);
  }
}

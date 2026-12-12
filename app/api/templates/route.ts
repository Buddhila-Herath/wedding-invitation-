import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/http";
import { listWeddingTemplates } from "@/lib/wedding/templates";
import { getPaymentSettings } from "@/lib/server/payments";

export async function GET() {
  try {
    return NextResponse.json({ success: true, data: { templates: await listWeddingTemplates(), currency: (await getPaymentSettings()).currency } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Listing public templates failed:", error);
    return jsonError("Unable to load templates.", 500);
  }
}

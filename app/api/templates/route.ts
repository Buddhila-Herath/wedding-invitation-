import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/http";
import { allowRequest } from "@/lib/server/rate-limit";
import { pageOf } from "@/lib/server/listing";
import { isEventCategory } from "@/lib/wedding/events";
import { GALLERY_PAGE, galleryPage } from "@/lib/wedding/gallery";
import { listPublicTemplates } from "@/lib/wedding/templates";
import { getPaymentSettings } from "@/lib/server/payments";

/** Public templates. The gallery asks for one page of a tab (?page, ?category, ?size); without ?page, all of them. */
export async function GET(request: Request) {
  try {
    if (!await allowRequest("site-read", 600, 60_000)) return jsonError("Too many requests. Try again in a minute.", 429);
    const params = new URL(request.url).searchParams;
    const templates = await listPublicTemplates();
    const wanted = params.get("category");
    const size = Math.min(24, Math.max(1, Math.trunc(Number(params.get("size"))) || GALLERY_PAGE));
    const list = params.has("page") ? galleryPage(templates, isEventCategory(wanted) ? wanted : "all", pageOf(params), size) : { templates };
    return NextResponse.json({ success: true, data: { ...list, currency: (await getPaymentSettings()).currency } }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Listing public templates failed:", error);
    return jsonError("Unable to load templates.", 500);
  }
}

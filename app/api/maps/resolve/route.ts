import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/server/auth";
import { getAuthenticatedCouple } from "@/lib/server/couple-auth";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { resolveMapsLink } from "@/lib/server/maps-link";
import { allowRequest } from "@/lib/server/rate-limit";

/** For the wedding editor: where a pasted Google Maps link (also a short maps.app.goo.gl link) points. Signed-in admin or couple only. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    if (!(await getAuthenticatedAdmin()) && !(await getAuthenticatedCouple())) return jsonError("Please sign in.", 401);
    if (!await allowRequest("maps-resolve", 30, 60_000)) return jsonError("Too many requests. Try again in a minute.", 429);
    const body = await readJson(request);
    if (body.error) return body.error;
    const url = (body.data as { url?: unknown } | null)?.url;
    if (typeof url !== "string" || url.length > 2048) return jsonError("Paste a Google Maps link.", 400);
    const found = await resolveMapsLink(url);
    if (!found) return jsonError("That is not a Google Maps link.", 400);
    return NextResponse.json({ success: true, data: { point: found.point, place: found.place } });
  } catch (error) {
    console.warn("Reading a Google Maps link failed:", error instanceof Error ? error.message : error);
    return jsonError("Could not read that link. Place the pin on the map instead.", 502);
  }
}

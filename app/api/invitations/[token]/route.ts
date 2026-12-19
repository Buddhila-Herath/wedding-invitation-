import { NextResponse } from "next/server";
import { jsonError } from "@/lib/server/http";
import { loadInvitation } from "@/lib/server/invitation";
import { allowRequest } from "@/lib/server/rate-limit";

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  void _request.url;
  try {
    const { token } = await params;
    // Guessing links is hopeless (256-bit), but this also stops floods.
    if (!await allowRequest("invitation-read", 120, 60_000)) return jsonError("Too many requests. Try again in a minute.", 429);
    const invitation = await loadInvitation(token, { countView: true });
    if (!invitation) return jsonError("Invitation not found.", 404);
    return NextResponse.json({ success: true, data: invitation }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Loading public invitation failed:", error);
    return jsonError("Unable to load this invitation.", 500);
  }
}

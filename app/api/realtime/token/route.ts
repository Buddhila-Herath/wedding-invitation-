import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/server/auth";
import { getAuthenticatedCouple } from "@/lib/server/couple-auth";
import { jsonError } from "@/lib/server/http";
import { allowFor, allowRequest } from "@/lib/server/rate-limit";
import { listenTicket } from "@/lib/server/realtime";
import { ADMIN_CHANNEL, coupleChannel } from "@/lib/realtime/shared";

/**
 * Gives a signed-in dashboard a short-lived ticket to listen on its own channel only:
 * the admin on "admin", a couple on their own couple channel. Anyone else gets nothing.
 * ?as=couple asks for the couple channel when one browser holds both sessions.
 */
export async function GET(request: Request) {
  try {
    // A wide limit per address; the real one is per signed-in person, so people sharing a network do not block each other.
    if (!await allowRequest("realtime-token", 600, 60_000)) return jsonError("Too many requests.", 429);
    const ticket = async (channel: string, who: string) => {
      if (!await allowFor("realtime-token", who, 60, 60_000)) return jsonError("Too many requests.", 429);
      return NextResponse.json({ success: true, data: await listenTicket(channel, who) }, { headers: { "Cache-Control": "no-store" } });
    };
    const wantsCouple = new URL(request.url).searchParams.get("as") === "couple";
    if (!wantsCouple) {
      const admin = await getAuthenticatedAdmin();
      if (admin) return ticket(ADMIN_CHANNEL, `admin:${admin._id}`);
    }
    const couple = await getAuthenticatedCouple();
    if (couple) return ticket(coupleChannel(couple._id), `couple:${couple._id}`);
    return jsonError("Please sign in.", 401);
  } catch (error) {
    console.error("Issuing a realtime ticket failed:", error);
    // Dashboards fall back to polling.
    return NextResponse.json({ success: true, data: { provider: "none" } }, { headers: { "Cache-Control": "no-store" } });
  }
}

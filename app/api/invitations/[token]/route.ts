import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { createGreeting, invitationGuestName } from "@/lib/guests/greetings";
import { hashInvitationToken } from "@/lib/guests/token";
import { viewUpdate } from "@/lib/guests/views";
import { normalizeLanguage } from "@/lib/i18n/messages";
import { jsonError, safeWedding } from "@/lib/server/http";
import { allowRequest } from "@/lib/server/rate-limit";

import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";
import { PUBLIC_WEDDING } from "@/lib/server/home-wedding";

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  void _request.url;
  try {
    const { token } = await params;
    // Guessing links is hopeless (256-bit), but this also stops floods.
    if (!await allowRequest("invitation-read", 120, 60_000)) return jsonError("Too many requests. Try again in a minute.", 429);
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return jsonError("Invitation not found.", 404);

    await connectToDatabase();
    const guest = await Guest.findOne({
      invitationTokenHash: hashInvitationToken(token),
      invitationStatus: "active",
    })
      .select("weddingId guestType primaryGuestName secondaryGuestName familyName rsvpStatus rsvpCount rsvpMessage")
      .lean();
    if (!guest) return jsonError("Invitation not found.", 404);

    const wedding = await Wedding.findOne({ _id: guest.weddingId ?? "primary", ...PUBLIC_WEDDING }).lean();
    if (!wedding) return jsonError("Invitation not found.", 404);

    // Count this open for the host's numbers. Never lets a counting problem break the invitation.
    try {
      await Guest.updateOne({ _id: guest._id }, viewUpdate(new Date()), { timestamps: false, updatePipeline: true });
    } catch (viewError) {
      console.error("Recording an invitation view failed:", viewError);
    }
    const language = normalizeLanguage(wedding.language);

    return NextResponse.json({
      success: true,
      data: {
        guest: {
          guestType: guest.guestType,
          greeting: createGreeting(guest, language),
          guestName: invitationGuestName(guest, language),
          rsvpStatus: guest.rsvpStatus ?? "pending",
          rsvpCount: guest.rsvpCount ?? 0,
          rsvpMessage: guest.rsvpMessage ?? "",
        },
        wedding: safeWedding(wedding),
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Loading public invitation failed:", error);
    return jsonError("Unable to load this invitation.", 500);
  }
}

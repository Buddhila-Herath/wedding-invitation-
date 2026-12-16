import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { hashInvitationToken } from "@/lib/guests/token";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { allowFor, allowRequest } from "@/lib/server/rate-limit";

import { rsvpSchema } from "@/lib/validations/rsvp";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";
import { PUBLIC_WEDDING } from "@/lib/server/home-wedding";
import { guestDisplayName } from "@/lib/guests/greetings";
import { notifyCouple } from "@/lib/server/notify";
import { invalidMessage } from "@/lib/validations/plain-text";

/** Public: the private invitation token is what authorises the reply. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const { token } = await params;
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return jsonError("Invitation not found.", 404);
    // A guest may change their reply a few times, not thousands.
    if (!await allowFor("rsvp", token, 20, 60 * 60_000) || !await allowRequest("rsvp", 100, 60 * 60_000)) return jsonError("Too many replies. Try again later.", 429);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = rsvpSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Please check your reply and try again."), 400);

    await connectToDatabase();
    const reply = {
      rsvpStatus: parsed.data.attending ? "accepted" as const : "declined" as const,
      rsvpCount: parsed.data.attending ? parsed.data.count : 0,
      rsvpMessage: parsed.data.message,
    };
    // Only for a site the public may see, as when the invitation is opened: not a draft, unpaid or suspended one.
    const found = await Guest.findOne({ invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" }).select("weddingId").lean();
    const owner = found ? await Wedding.findOne({ _id: found.weddingId ?? "primary", ...PUBLIC_WEDDING }).select("coupleId").lean<{ coupleId?: string }>() : null;
    if (!found || !owner) return jsonError("Invitation not found.", 404);
    const guest = await Guest.findOneAndUpdate(
      { _id: found._id, invitationStatus: "active" },
      { ...reply, rsvpAt: new Date() },
      { returnDocument: "after", runValidators: true },
    ).lean();
    if (!guest) return jsonError("Invitation not found.", 404);
    await notifyCouple(owner.coupleId, "rsvp.received", { guest: guestDisplayName(guest), attending: parsed.data.attending, count: reply.rsvpCount });
    return NextResponse.json({ success: true, data: reply });
  } catch (error) {
    console.error("Saving RSVP failed:", error);
    return jsonError("Unable to save your reply.", 500);
  }
}

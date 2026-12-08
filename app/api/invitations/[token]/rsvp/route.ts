import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { hashInvitationToken } from "@/lib/guests/token";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { rsvpSchema } from "@/lib/validations/rsvp";
import Guest from "@/models/Guest";

/** Public: the private invitation token is what authorises the reply. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const { token } = await params;
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return jsonError("Invitation not found.", 404);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = rsvpSchema.safeParse(body.data);
    if (!parsed.success) return jsonError("Please check your reply and try again.", 400);

    await connectToDatabase();
    const reply = {
      rsvpStatus: parsed.data.attending ? "accepted" as const : "declined" as const,
      rsvpCount: parsed.data.attending ? parsed.data.count : 0,
      rsvpMessage: parsed.data.message,
    };
    const guest = await Guest.findOneAndUpdate(
      { invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" },
      { ...reply, rsvpAt: new Date() },
      { returnDocument: "after", runValidators: true },
    ).lean();
    if (!guest) return jsonError("Invitation not found.", 404);
    return NextResponse.json({ success: true, data: reply });
  } catch (error) {
    console.error("Saving RSVP failed:", error);
    return jsonError("Unable to save your reply.", 500);
  }
}

import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { getAppUrl } from "@/lib/server/app-url";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { guestRecordFilter } from "@/lib/guests/scope";
import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { emailInvitation } from "@/lib/server/email";
import Guest from "@/models/Guest";

/** Links are stored only as hashes, so sharing again means issuing a new one. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    const weddingId = new URL(request.url).searchParams.get("weddingId") ?? "primary";
    if (!isValidObjectId(id) || !/^[A-Za-z0-9-]{1,80}$/.test(weddingId)) return jsonError("Guest not found.", 404);

    await connectToDatabase();
    const token = createInvitationToken();
    const guest = await Guest.findOneAndUpdate(
      guestRecordFilter(id, weddingId),
      { invitationTokenHash: hashInvitationToken(token) },
      { returnDocument: "after" },
    ).lean();
    if (!guest) return jsonError("Guest not found.", 404);
    const invitationUrl = new URL(`/invite/${token}`, getAppUrl(request)).toString();
    const email = guest.invitationStatus === "active" ? await emailInvitation(guest as unknown as Parameters<typeof emailInvitation>[0], weddingId, invitationUrl) : undefined;
    return NextResponse.json({ success: true, data: { invitationUrl, email } });
  } catch (error) {
    console.error("Creating a new invitation link failed:", error);
    return jsonError("Unable to create a new link.", 500);
  }
}

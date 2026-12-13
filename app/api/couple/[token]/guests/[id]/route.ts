import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { guestRecordFilter } from "@/lib/guests/scope";
import { getAppUrl } from "@/lib/server/app-url";
import { findCoupleWedding } from "@/lib/server/couple";
import { emailInvitation } from "@/lib/server/email";
import { jsonError, readJson, safeGuest, verifySameOrigin } from "@/lib/server/http";
import { guestInputSchema } from "@/lib/validations/guest";
import Guest from "@/models/Guest";
import Wish from "@/models/Wish";
import { invalidMessage } from "@/lib/validations/plain-text";

type RouteContext = { params: Promise<{ token: string; id: string }> };
const missing = () => jsonError("Guest not found.", 404);

/** A new invitation link, for sending again. */
export async function POST(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const { token, id } = await params;
    const wedding = await findCoupleWedding(token);
    if (!wedding || !isValidObjectId(id)) return missing();
    const invitation = createInvitationToken();
    // A guest the planner revoked stays revoked.
    const guest = await Guest.findOneAndUpdate(
      { $and: [guestRecordFilter(id, wedding._id), { invitationStatus: "active" }] },
      { invitationTokenHash: hashInvitationToken(invitation) },
    ).lean();
    if (!guest) return missing();
    const invitationUrl = new URL(`/invite/${invitation}`, getAppUrl(request)).toString();
    const email = await emailInvitation(guest as unknown as Parameters<typeof emailInvitation>[0], wedding._id, invitationUrl);
    return NextResponse.json({ success: true, data: { invitationUrl, email } });
  } catch (error) {
    console.error("Making a new invitation link failed:", error);
    return jsonError("Unable to make a new link.", 500);
  }
}

/** Corrects a guest's details. Their link and reply stay. */
export async function PATCH(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const { token, id } = await params;
    const wedding = await findCoupleWedding(token);
    if (!wedding || !isValidObjectId(id)) return missing();
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = guestInputSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Please check the guest's details."), 400);
    const guest = await Guest.findOne(guestRecordFilter(id, wedding._id));
    if (!guest) return missing();
    guest.set({ secondaryGuestName: undefined, familyName: undefined, email: undefined, phone: undefined, ...parsed.data });
    await guest.save();
    return NextResponse.json({ success: true, data: { guest: safeGuest(guest.toObject()) } });
  } catch (error) {
    console.error("Editing the couple's guest failed:", error);
    return jsonError("Unable to save the guest.", 500);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const { token, id } = await params;
    const wedding = await findCoupleWedding(token);
    if (!wedding || !isValidObjectId(id)) return missing();
    if (!await Guest.findOneAndDelete(guestRecordFilter(id, wedding._id))) return missing();
    await Wish.deleteOne({ guestId: id });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Removing the couple's guest failed:", error);
    return jsonError("Unable to remove the guest.", 500);
  }
}

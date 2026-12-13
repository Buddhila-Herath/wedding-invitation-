import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { notifyCouple } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";
import { z } from "zod";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { SEND_BATCH, type SendResult } from "@/lib/guests/send-types";
import { internationalNumber } from "@/lib/guests/share";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { getAppUrl } from "@/lib/server/app-url";
import { emailEnabled, emailInvitation } from "@/lib/server/email";
import { jsonError, readJson, safeGuest } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { sendCapReached } from "@/lib/server/rate-limit";
import { deliverWhatsApp, whatsAppEnabled } from "@/lib/server/whatsapp";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";

type StoredGuest = Record<string, unknown> & {
  _id: unknown; guestType: string; primaryGuestName: string; secondaryGuestName?: string; familyName?: string; email?: string; phone?: string;
};

const sendSchema = z.object({
  ids: z.array(z.string().refine((id) => isValidObjectId(id))).min(1).max(SEND_BATCH),
  channels: z.array(z.enum(["email", "whatsapp"])).min(1).max(2),
}).strict();

/** Everyone who can be sent an invitation. The caller has checked access to the wedding. */
export async function listRecipients(weddingId: string) {
  await connectToDatabase();
  const guests = await Guest.find({ $and: [guestWeddingFilter(weddingId), { invitationStatus: "active" }] })
    .sort({ createdAt: -1 }).limit(2000).lean<StoredGuest[]>();
  return NextResponse.json({
    success: true,
    data: {
      emailEnabled: emailEnabled(),
      whatsAppEnabled: whatsAppEnabled(),
      guests: guests.map((guest) => {
        const { id, emailStatus, whatsAppStatus, rsvpStatus } = safeGuest(guest);
        const name = guest.secondaryGuestName
          ? `${guest.primaryGuestName} & ${guest.secondaryGuestName}`
          : [guest.primaryGuestName, guest.familyName].filter(Boolean).join(" ");
        const phone = guest.phone && internationalNumber(guest.phone) ? guest.phone : "";
        return { id, name, email: guest.email ?? "", phone, emailStatus, whatsAppStatus, rsvpStatus };
      }),
    },
  }, { headers: { "Cache-Control": "no-store" } });
}

/**
 * Sends each chosen guest one new link by every chosen route they can receive.
 * Links are stored only as hashes, so sending means issuing a new one. It
 * replaces the old link only if at least one message was accepted.
 */
export async function sendInvitations(request: Request, weddingId: string, actor: string) {
  const body = await readJson(request);
  if (body.error) return body.error;
  const parsed = sendSchema.safeParse(body.data);
  if (!parsed.success) return jsonError("Choose guests and how to send.", 400);
  const useEmail = parsed.data.channels.includes("email") && emailEnabled();
  const useWhatsApp = parsed.data.channels.includes("whatsapp") && whatsAppEnabled();
  if (!useEmail && !useWhatsApp) return jsonError("That way of sending is not set up yet.", 409);

  await connectToDatabase();
  const wedding = await Wedding.findById(weddingId).select("eventType groomName brideName eventTitle hostName").lean<{ eventType?: string; groomName?: string; brideName?: string; eventTitle?: string; hostName?: string }>();
  if (!wedding) return jsonError("Wedding site not found.", 404);
  const guests = await Guest.find({ $and: [guestWeddingFilter(weddingId), { _id: { $in: parsed.data.ids }, invitationStatus: "active" }] }).lean<StoredGuest[]>();
  const baseUrl = getAppUrl(request);

  const results: SendResult[] = [];
  for (const guest of guests) {
    const result: SendResult = { id: String(guest._id) };
    const token = createInvitationToken();
    const link = new URL(`/invite/${token}`, baseUrl).toString();
    if (useEmail && guest.email) {
      result.email = await emailInvitation(guest, weddingId, link);
      if (result.email === "failed" && await sendCapReached(weddingId, "email")) result.error = "Today's email limit for this site is used up. Try again tomorrow.";
    }
    if (useWhatsApp && internationalNumber(guest.phone ?? "")) {
      const failure = await deliverWhatsApp(guest, wedding, link, weddingId);
      result.whatsapp = failure ? "failed" : "sent";
      if (failure) result.error = failure;
    }
    if (result.email === "sent" || result.whatsapp === "sent") {
      await Guest.updateOne({ _id: guest._id }, { invitationTokenHash: hashInvitationToken(token) });
    }
    results.push(result);
  }
  const tally = (channel: "email" | "whatsapp") => results.filter((result) => result[channel] === "sent").length;
  await audit({ action: "invitations_send", outcome: "success", actor, weddingId, detail: `email ${tally("email")} sent, whatsapp ${tally("whatsapp")} sent of ${results.length}` });
  // Tell the couple who owns this wedding how it went (on their dashboard and as a push), whoever sent it.
  const delivered = results.filter((result) => result.email === "sent" || result.whatsapp === "sent").length;
  const owner = await Wedding.findById(weddingId).select("coupleId").lean<{ coupleId?: string }>();
  await notifyCouple(owner?.coupleId, delivered === results.length ? "send.completed" : "send.failed", { sent: delivered, failed: results.length - delivered, total: results.length });
  return NextResponse.json({ success: true, data: { results } });
}

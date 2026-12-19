import { guestDisplayName } from "@/lib/guests/greetings";
import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { notifyCouple } from "@/lib/server/notify";
import { audit } from "@/lib/server/audit";
import { z } from "zod";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { REMINDER_COOLDOWN_MS, SEND_BATCH, type SendResult } from "@/lib/guests/send-types";
import { internationalNumber } from "@/lib/guests/share";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { getAppUrl } from "@/lib/server/app-url";
import { emailEnabled, emailInvitation } from "@/lib/server/email";
import { jsonError, readJson, safeGuest } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { sendCapReached } from "@/lib/server/rate-limit";
import { deliverWhatsApp, whatsAppEnabled, whatsAppNote, whatsAppProvider, whatsAppReminderEnabled } from "@/lib/server/whatsapp";
import { queueStatus, SITE_WORDING_FIELDS, type QueueSite } from "@/lib/server/whatsapp-queue";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";

type StoredGuest = Record<string, unknown> & {
  _id: unknown; guestType: string; primaryGuestName: string; secondaryGuestName?: string; familyName?: string; email?: string; phone?: string;
};

const sendSchema = z.object({
  ids: z.array(z.string().refine((id) => isValidObjectId(id))).min(1).max(SEND_BATCH),
  channels: z.array(z.enum(["email", "whatsapp"])).min(1).max(2),
  // "reminder" nudges guests who have not replied; anyone who already replied is left out.
  kind: z.enum(["invitation", "reminder"]).default("invitation"),
}).strict();

/** Everyone who can be sent an invitation. The caller has checked access to the wedding. */
export async function listRecipients(weddingId: string) {
  await connectToDatabase();
  const guests = await Guest.find({ $and: [guestWeddingFilter(weddingId), { invitationStatus: "active" }] })
    .sort({ createdAt: -1 }).limit(2000).lean<StoredGuest[]>();
  const linked = whatsAppProvider() === "web";
  const [whatsApp, whatsAppReminder, note, queue] = await Promise.all([whatsAppEnabled(), whatsAppReminderEnabled(), whatsAppNote(), linked ? queueStatus(weddingId) : null]);
  return NextResponse.json({
    success: true,
    data: {
      emailEnabled: emailEnabled(),
      whatsAppEnabled: whatsApp,
      whatsAppReminderEnabled: whatsAppReminder,
      // Linked-number mode only: messages go out one at a time from a queue, and why it may be unavailable.
      whatsAppQueued: linked,
      whatsAppNote: note,
      queue,
      guests: guests.map((guest) => {
        const { id, emailStatus, whatsAppStatus, rsvpStatus, viewCount, reminderSentAt } = safeGuest(guest);
        const name = guestDisplayName(guest);
        const phone = guest.phone && internationalNumber(guest.phone) ? guest.phone : "";
        return { id, name, email: guest.email ?? "", phone, emailStatus, whatsAppStatus, rsvpStatus, opened: Number(viewCount) > 0, remindedAt: reminderSentAt instanceof Date ? reminderSentAt.toISOString() : undefined };
      }),
    },
  }, { headers: { "Cache-Control": "no-store" } });
}

/** Just the WhatsApp queue, for the sending panel to check on progress without reloading the guest list. */
export async function listQueue(weddingId: string) {
  return NextResponse.json({ success: true, data: { queue: await queueStatus(weddingId) } }, { headers: { "Cache-Control": "no-store" } });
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
  const reminder = parsed.data.kind === "reminder";
  const useEmail = parsed.data.channels.includes("email") && emailEnabled();
  const useWhatsApp = parsed.data.channels.includes("whatsapp") && (reminder ? await whatsAppReminderEnabled() : await whatsAppEnabled());
  if (!useEmail && !useWhatsApp) return jsonError("That way of sending is not set up yet.", 409);

  await connectToDatabase();
  const wedding = await Wedding.findById(weddingId).select(SITE_WORDING_FIELDS).lean<QueueSite>();
  if (!wedding) return jsonError("Wedding site not found.", 404);
  // A reminder goes only to guests who have not replied, whatever was ticked.
  const guests = await Guest.find({ $and: [guestWeddingFilter(weddingId), { _id: { $in: parsed.data.ids }, invitationStatus: "active" }, reminder ? { rsvpStatus: { $in: ["pending", null] } } : {}] }).lean<StoredGuest[]>();
  const baseUrl = getAppUrl(request);

  const results: SendResult[] = [];
  for (const guest of guests) {
    const result: SendResult = { id: String(guest._id) };
    // Nobody is nagged more than once a day, however many times the button is pressed.
    const last = guest.reminderSentAt instanceof Date ? guest.reminderSentAt.getTime() : 0;
    if (reminder && Date.now() - last < REMINDER_COOLDOWN_MS) {
      result.skipped = "Already reminded in the last 24 hours.";
      results.push(result);
      continue;
    }
    const token = createInvitationToken();
    const link = new URL(`/invite/${token}`, baseUrl).toString();
    if (useEmail && guest.email) {
      result.email = await emailInvitation(guest, weddingId, link, { reminder });
      if (result.email === "failed" && await sendCapReached(weddingId, "email")) result.error = "Today's email limit for this site is used up. Try again tomorrow.";
    }
    if (useWhatsApp && internationalNumber(guest.phone ?? "")) {
      // When only WhatsApp is used and it is queued, the worker switches the guest to the new link once it is really sent.
      const delivery = await deliverWhatsApp(guest, wedding, link, weddingId, reminder, { newTokenHash: result.email === "sent" ? undefined : hashInvitationToken(token) });
      if (delivery.state === "failed") { result.whatsapp = "failed"; result.error = delivery.error; }
      else if (delivery.state === "skipped") { if (result.email !== "sent") result.skipped = delivery.reason; }
      else result.whatsapp = delivery.state;
    }
    if (result.email === "sent" || result.whatsapp === "sent") {
      await Guest.updateOne({ _id: guest._id }, reminder
        ? { invitationTokenHash: hashInvitationToken(token), reminderSentAt: new Date(), $inc: { reminderCount: 1 } }
        : { invitationTokenHash: hashInvitationToken(token) });
    }
    results.push(result);
  }
  const tally = (channel: "email" | "whatsapp") => results.filter((result) => result[channel] === "sent").length;
  const queuedCount = results.filter((result) => result.whatsapp === "queued").length;
  await audit({ action: reminder ? "reminders_send" : "invitations_send", outcome: "success", actor, weddingId, detail: `email ${tally("email")} sent, whatsapp ${tally("whatsapp")} sent${queuedCount ? `, ${queuedCount} queued` : ""} of ${results.length}` });
  // Tell the couple who owns this wedding how it went (on their dashboard and as a push), whoever sent it.
  // Queued messages were accepted: they go out one at a time, and a failure then shows on the guest.
  const delivered = results.filter((result) => result.email === "sent" || result.whatsapp === "sent" || result.whatsapp === "queued").length;
  const attempted = results.filter((result) => !result.skipped).length;
  const owner = await Wedding.findById(weddingId).select("coupleId").lean<{ coupleId?: string }>();
  await notifyCouple(owner?.coupleId, delivered === attempted ? "send.completed" : "send.failed", { sent: delivered, failed: attempted - delivered, total: attempted, queued: queuedCount });
  return NextResponse.json({ success: true, data: { results } });
}

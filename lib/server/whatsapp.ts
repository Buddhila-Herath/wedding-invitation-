import { internationalNumber } from "@/lib/guests/share";
import { invitationGuestName } from "@/lib/guests/greetings";
import { eventHeadline, invitePhrase, isWedding } from "@/lib/wedding/events";
import type { GuestType } from "@/models/Guest";
import { hashInvitationToken } from "@/lib/guests/token";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { getAppUrl } from "@/lib/server/app-url";
import { jsonError, readJson } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { takeSendSlot } from "@/lib/server/rate-limit";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";
import { NextResponse } from "next/server";
import { enqueueWhatsApp, SITE_WORDING_FIELDS, webWhatsAppStatus, type Delivered, type QueueSite } from "@/lib/server/whatsapp-queue";

/**
 * How WhatsApp messages go out:
 *  - "web"   the linked WhatsApp number (whatsapp-worker/): free, any wording, one message at a time from a queue.
 *  - "cloud" Meta's WhatsApp Cloud API with approved templates (the default when WHATSAPP_TOKEN is set).
 *  - "none"  automatic WhatsApp is off; the manual share link still works.
 * WHATSAPP_PROVIDER picks one; without it, the Cloud API is used if its token is set.
 */
export type WhatsAppProvider = "web" | "cloud" | "none";

const cloudConfigured = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

export function whatsAppProvider(): WhatsAppProvider {
  const wanted = process.env.WHATSAPP_PROVIDER?.trim().toLowerCase();
  if (wanted === "web") return "web";
  if (wanted === "none") return "none";
  return cloudConfigured() ? "cloud" : "none";
}

/** Whether automatic WhatsApp can take messages now. For the linked number: the worker is running and the number is linked. */
export async function whatsAppEnabled() {
  const provider = whatsAppProvider();
  if (provider === "web") return (await webWhatsAppStatus()).usable;
  return provider === "cloud" && cloudConfigured();
}

/** Why automatic WhatsApp is unavailable, when it is. Only the linked-number provider has something to say. */
export async function whatsAppNote() {
  return whatsAppProvider() === "web" ? (await webWhatsAppStatus()).note : undefined;
}

type Recipient = { _id: unknown; guestType?: string; primaryGuestName: string; secondaryGuestName?: string; familyName?: string; phone?: string };
type Site = { eventType?: string; groomName?: string; brideName?: string; eventTitle?: string; hostName?: string };

/** Reminders go out on their own approved template (WHATSAPP_REMINDER_TEMPLATE, same three values), or not at all. */
export async function whatsAppReminderEnabled() {
  if (!await whatsAppEnabled()) return false;
  // The linked number sends any text, so reminders need no template of their own.
  return whatsAppProvider() === "web" || Boolean(process.env.WHATSAPP_REMINDER_TEMPLATE?.trim());
}

/**
 * "couple" (default): the original approved template, {{2}} = "Kasun & Nadeesha"; weddings only.
 * "generic": one template for every event — "Hello {{1}}, You are invited to {{2}}. ... {{3}}" —
 * with {{2}} = "the wedding of Kasun & Nadeesha" or "Nadeesha's Birthday Celebration".
 */
export function whatsAppTemplateStyle(): "couple" | "generic" {
  return process.env.WHATSAPP_TEMPLATE_STYLE?.trim().toLowerCase() === "generic" ? "generic" : "couple";
}

export const EVENTS_NEED_GENERIC_TEMPLATE = "Automatic WhatsApp for events needs the generic template. Share the link yourself, or ask the platform to switch it on.";

/** The three template values, or the reason this site cannot use the approved template. */
export function whatsAppValues(guest: Recipient, site: Site, link: string): string[] | { error: string } {
  if (whatsAppTemplateStyle() === "generic") {
    const name = invitationGuestName({ guestType: (guest.guestType as GuestType | undefined) ?? "individual", primaryGuestName: guest.primaryGuestName, secondaryGuestName: guest.secondaryGuestName, familyName: guest.familyName });
    return [name, invitePhrase(site), link];
  }
  if (!isWedding(site)) return { error: EVENTS_NEED_GENERIC_TEMPLATE };
  const name = guest.secondaryGuestName
    ? `${guest.primaryGuestName} & ${guest.secondaryGuestName}`
    : [guest.primaryGuestName, guest.familyName].filter(Boolean).join(" ");
  return [name, eventHeadline(site), link];
}

/**
 * Sends one invitation or reminder by WhatsApp, by whichever provider is on.
 * Cloud: sends the approved template now and records the result. Linked number: puts the message in the queue
 * (the worker sends it later, one at a time); `newTokenHash` is the link to switch the guest to once it is out.
 */
export async function deliverWhatsApp(guest: Recipient, wedding: Site & QueueSite, link: string, weddingId: string, reminder = false, options: { newTokenHash?: string } = {}): Promise<Delivered> {
  if (whatsAppProvider() === "web") {
    return enqueueWhatsApp({ weddingId, guest, site: wedding, link, kind: reminder ? "reminder" : "invitation", newTokenHash: options.newTokenHash });
  }
  const to = internationalNumber(guest.phone ?? "");
  if (!to) return { state: "failed", error: "Add the guest's number starting with + and the country code." };
  const values = whatsAppValues(guest, wedding, link);
  if (!Array.isArray(values)) return { state: "failed", error: values.error };
  if (!await takeSendSlot(weddingId, "whatsapp")) return { state: "failed", error: "Today's WhatsApp limit for this site is used up. Try again tomorrow." };
  let failure: string | null;
  try {
    const response = await fetch(`https://graph.facebook.com/v23.0/${encodeURIComponent(process.env.WHATSAPP_PHONE_NUMBER_ID!)}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: reminder ? process.env.WHATSAPP_REMINDER_TEMPLATE!.trim() : process.env.WHATSAPP_TEMPLATE || "wedding_invitation",
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
          components: [{ type: "body", parameters: values.map((text) => ({ type: "text", text: text.replace(/\s+/g, " ") })) }],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const reply = response.ok ? null : await response.json().catch(() => null) as { error?: { message?: string } } | null;
    failure = response.ok ? null : `WhatsApp refused the message: ${reply?.error?.message ?? response.status}`;
  } catch {
    failure = "WhatsApp could not be reached.";
  }
  if (failure) console.error("Sending on WhatsApp failed:", failure);
  await Guest.updateOne({ _id: guest._id }, failure ? { whatsAppFailedTo: guest.phone } : { whatsAppSentTo: guest.phone, $unset: { whatsAppFailedTo: 1 } });
  return failure ? { state: "failed", error: failure } : { state: "sent" };
}

/**
 * Sends to the guest a link belongs to. The caller has already checked who is
 * asking and which wedding they may use.
 */
export async function sendInvitationByWhatsApp(request: Request, weddingId: string) {
  if (!await whatsAppEnabled()) return jsonError("Automatic WhatsApp is not set up yet.", 409);
  const body = await readJson(request);
  if (body.error) return body.error;
  const link = (body.data as { link?: unknown } | null)?.link;
  const token = typeof link === "string" ? /\/invite\/([A-Za-z0-9_-]{43})$/.exec(link)?.[1] : undefined;
  if (!token) return jsonError("This is not an invitation link.", 400);

  await connectToDatabase();
  const guest = await Guest.findOne({ $and: [guestWeddingFilter(weddingId), { invitationTokenHash: hashInvitationToken(token), invitationStatus: "active" }] }).lean<Recipient>();
  const wedding = await Wedding.findById(weddingId).select(SITE_WORDING_FIELDS).lean<Site & QueueSite>();
  if (!guest || !wedding) return jsonError("This link is no longer active.", 404);
  if (!internationalNumber(guest.phone ?? "")) return jsonError("Add the guest's number starting with + and the country code.", 400);
  // The link is rebuilt here, so the message can only ever point at this site.
  const delivery = await deliverWhatsApp(guest, wedding, new URL(`/invite/${token}`, getAppUrl(request)).toString(), weddingId);
  if (delivery.state === "failed") return jsonError(delivery.error, 502);
  if (delivery.state === "skipped") return jsonError(delivery.reason, 409);
  return NextResponse.json({ success: true, data: { queued: delivery.state === "queued" } });
}

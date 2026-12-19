import { NextResponse } from "next/server";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { guestWeddingFilter } from "@/lib/guests/scope";
import { PAGE_SIZE, pageCount, pageOf, searchPattern } from "@/lib/server/listing";
import { getAppUrl } from "@/lib/server/app-url";
import { findCoupleWedding } from "@/lib/server/couple";
import { emailEnabled, emailInvitation } from "@/lib/server/email";
import { whatsAppEnabled } from "@/lib/server/whatsapp";
import { jsonError, readJson, safeGuest, verifySameOrigin } from "@/lib/server/http";
import { guestInputSchema } from "@/lib/validations/guest";
import Guest from "@/models/Guest";
import Wedding from "@/models/Wedding";
import Wish from "@/models/Wish";
import PaymentRequest from "@/models/PaymentRequest";
import { revalidateTag } from "next/cache";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import { invalidMessage } from "@/lib/validations/plain-text";
import { eventTypeOf } from "@/lib/wedding/events";

type RouteContext = { params: Promise<{ token: string }> };
const MAX_GUESTS = 1000;
const gone = () => jsonError("This link is not active. Ask your planner for a new one.", 404);

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { token } = await params;
    const wedding = await findCoupleWedding(token);
    if (!wedding) return gone();
    // With ?page the guest list sends one page plus totals; without it, everything (the charts need that).
    const query = new URL(request.url).searchParams;
    const paged = query.has("page");
    const page = pageOf(query);
    const search = searchPattern(query);
    const status = query.get("status");
    const mine = guestWeddingFilter(wedding._id);
    const filter = { $and: [
      mine,
      status === "accepted" || status === "declined" ? { rsvpStatus: status } : status === "pending" ? { rsvpStatus: { $in: ["pending", null] } } : {},
      search ? { $or: ["primaryGuestName", "secondaryGuestName", "familyName"].map((field) => ({ [field]: search })) } : {},
    ] };
    const guests = await Guest.find(paged ? filter : mine).sort({ createdAt: -1 }).skip(paged ? (page - 1) * PAGE_SIZE : 0).limit(paged ? PAGE_SIZE : MAX_GUESTS).lean();
    let paging: Record<string, unknown> = {};
    if (paged) {
      const [matching, replies, messages] = await Promise.all([
        Guest.countDocuments(filter),
        Guest.aggregate<{ _id: string | null; invitations: number; people: number }>([{ $match: mine }, { $group: { _id: "$rsvpStatus", invitations: { $sum: 1 }, people: { $sum: "$rsvpCount" } } }]),
        Guest.find({ $and: [mine, { rsvpMessage: { $nin: [null, ""] } }] }).sort({ rsvpAt: -1 }).limit(200).lean(),
      ]);
      const stats = { all: 0, accepted: 0, declined: 0, pending: 0, people: 0 };
      for (const reply of replies) {
        stats.all += reply.invitations;
        if (reply._id === "accepted") { stats.accepted += reply.invitations; stats.people += reply.people; }
        else if (reply._id === "declined") stats.declined += reply.invitations;
        else stats.pending += reply.invitations;
      }
      paging = { page, pageCount: pageCount(matching), stats, replyMessages: messages.map((guest) => safeGuest(guest)) };
    }
    const wishes = await Wish.find({ weddingId: wedding._id }).sort({ updatedAt: -1 }).limit(MAX_GUESTS).lean();
    return NextResponse.json(
      { success: true, data: { wishes: wishes.map(({ _id, name, message }) => ({ id: String(_id), name, message })), wedding: { groomName: wedding.groomName ?? "", brideName: wedding.brideName ?? "", eventType: eventTypeOf(wedding), eventTitle: wedding.eventTitle ?? "", hostName: wedding.hostName ?? "", templateId: wedding.templateId ?? "classic-gold", wishesEnabled: wedding.content?.wishes?.enabled === true }, guests: guests.map((guest) => safeGuest(guest)), ...paging, emailEnabled: emailEnabled(), whatsAppEnabled: await whatsAppEnabled() } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Loading the couple's guests failed:", error);
    return jsonError("Unable to load your guests.", 500);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const { token } = await params;
    const wedding = await findCoupleWedding(token);
    if (!wedding) return gone();
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = guestInputSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Please check the guest's details."), 400);
    if (await Guest.countDocuments(guestWeddingFilter(wedding._id)) >= MAX_GUESTS) return jsonError("The guest list is full.", 409);

    const invitation = createInvitationToken();
    const guest = await Guest.create({ weddingId: wedding._id, ...parsed.data, invitationTokenHash: hashInvitationToken(invitation), invitationStatus: "active" });
    const invitationUrl = new URL(`/invite/${invitation}`, getAppUrl(request)).toString();
    const email = await emailInvitation(guest.toObject(), wedding._id, invitationUrl);
    return NextResponse.json(
      { success: true, data: { guest: safeGuest(guest.toObject()), invitationUrl, email } },
      { status: 201 },
    );
  } catch (error) {
    console.error("Adding the couple's guest failed:", error);
    return jsonError("Unable to add the guest.", 500);
  }
}

/** The couple picks the design their guests see. Their wording and photos stay. */
export async function PATCH(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const wedding = await findCoupleWedding((await params).token);
    if (!wedding) return gone();
    const body = await readJson(request);
    if (body.error) return body.error;
    const { templateId, wishesEnabled } = (body.data ?? {}) as { templateId?: unknown; wishesEnabled?: unknown };
    if (typeof wishesEnabled === "boolean") {
      await Wedding.updateOne({ _id: wedding._id }, { $set: { "content.wishes.enabled": wishesEnabled } });
      revalidateTag("wedding-metadata", { expire: 0 });
      if (wedding.slug) revalidateTag(`wedding-site-${wedding.slug}`, { expire: 0 });
      return NextResponse.json({ success: true });
    }
    const template = typeof templateId === "string" ? await findWeddingTemplate(templateId) : null;
    if (!template) return jsonError("The selected template does not exist.", 400);
    // Hidden templates are not offered any more, except to the site already using one.
    if (template.isPublic === false && template.id !== wedding.templateId) return jsonError("The selected template does not exist.", 400);
    // A template made for one account stays with that account.
    if (template.ownerCoupleId && !await Wedding.exists({ _id: wedding._id, coupleId: template.ownerCoupleId })) return jsonError("The selected template does not exist.", 400);
    // A design change never turns a wedding into another kind of event (or back).
    if (eventTypeOf(template) !== eventTypeOf(wedding)) return jsonError("This design is made for a different kind of event.", 400);
    if (wedding.viaAccount && template.price && !await PaymentRequest.exists({ weddingId: wedding._id, templateId: template.id, status: "approved" })) {
      return jsonError("This template is not included in your purchase. Please contact us to change to it.", 402);
    }
    await Wedding.updateOne(
      { _id: wedding._id },
      { $set: { templateId: template.id, "content.design": { template: template.theme, sections: template.sections, style: template.style ?? {} } } },
    );
    revalidateTag("wedding-metadata", { expire: 0 });
    if (wedding.slug) revalidateTag(`wedding-site-${wedding.slug}`, { expire: 0 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Choosing the couple's template failed:", error);
    return jsonError("Unable to change the template.", 500);
  }
}

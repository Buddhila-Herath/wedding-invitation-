import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { findOwnedWedding } from "@/lib/server/couple-auth";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { notifyCouple } from "@/lib/server/notify";
import { latestPayment } from "@/lib/server/payments";
import { requestAssignSchema } from "@/lib/validations/request";
import { defaultContentFor } from "@/lib/wedding/default-content";
import { DEFAULT_WEDDING_TEMPLATES } from "@/lib/wedding/default-templates";
import { eventTypeOf, isWedding, organizerName } from "@/lib/wedding/events";
import { createSiteSlug } from "@/lib/wedding/slug";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import CoupleAccount from "@/models/CoupleAccount";
import CustomRequest from "@/models/CustomRequest";
import Wedding from "@/models/Wedding";
import WeddingTemplate from "@/models/WeddingTemplate";

/**
 * Hands an approved request its design: a locked site for the requester on the chosen template, at the
 * quoted price. They pay through the normal receipt flow. For a "custom template" request the template
 * becomes private to that account.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = requestAssignSchema.safeParse(body.data);
    if (!parsed.success) return jsonError("Choose a template.", 400);
    const { id } = await params;
    await connectToDatabase();
    const record = await CustomRequest.findById(id);
    if (!record) return jsonError("Request not found.", 404);
    if (record.status !== "approved" || !record.quotedPrice) return jsonError("Approve the request with a price first.", 409);
    const template = await findWeddingTemplate(parsed.data.templateId);
    if (!template) return jsonError("That template does not exist.", 404);
    const eventType = eventTypeOf(template);
    if (isWedding(eventType)) return jsonError("Choose a template that is not a wedding template.", 400);
    if (template.ownerCoupleId && template.ownerCoupleId !== record.coupleId) return jsonError("That template belongs to another account.", 409);
    const couple = await CoupleAccount.findById(record.coupleId).lean<{ _id: string; weddingId?: string; organizerName?: string; groomName?: string; brideName?: string }>();
    if (!couple) return jsonError("That account no longer exists.", 404);

    const existing = await findOwnedWedding(couple);
    if (existing && ["active", "suspended"].includes(existing.accessStatus ?? "active")) return jsonError("This account already has an unlocked site. Each account has one site.", 409);
    if (existing && (await latestPayment(existing._id))?.status === "pending") return jsonError("This account has a receipt waiting. Review it first.", 409);

    if (record.kind === "template") {
      // A new or copied template only: a built-in or shared one would disappear for everyone else.
      const builtIn = DEFAULT_WEDDING_TEMPLATES.some((item) => item.id === template.id);
      if (builtIn || await Wedding.exists({ templateId: template.id, coupleId: { $ne: record.coupleId } })) {
        return jsonError("Make a new template for this request (or a copy). Built-in and already used templates cannot be made private.", 409);
      }
      await WeddingTemplate.updateOne({ _id: template.id }, { $set: { ownerCoupleId: record.coupleId, isPublic: false, price: record.quotedPrice } });
    }

    const content = defaultContentFor(template, template.inviteMessage ?? "");
    content.design = { template: template.theme, sections: template.sections, style: template.style ?? {} };
    content.wishes = { ...content.wishes, enabled: true };
    const site = {
      templateId: template.id, eventType, accessStatus: "draft", quotedPrice: record.quotedPrice, content,
      eventTitle: record.eventName, eventLabel: record.eventType, eventDescription: record.description, hostName: organizerName(couple),
    };
    let weddingId = existing?._id;
    if (weddingId) {
      await Wedding.updateOne({ _id: weddingId, coupleId: record.coupleId }, { $set: site });
    } else {
      weddingId = randomUUID();
      await Wedding.create({ _id: weddingId, coupleId: record.coupleId, ...site, slug: createSiteSlug({ eventType, eventTitle: record.eventName, hostName: site.hostName }) });
      await CoupleAccount.updateOne({ _id: record.coupleId }, { $set: { weddingId } });
    }
    record.templateId = template.id;
    record.weddingId = weddingId;
    await record.save();
    await notifyCouple(record.coupleId, "request.updated", { requestId: id, title: record.eventName, status: "ready for payment" });
    await audit({ action: "custom_request_assign", outcome: "success", actor: `admin:${auth.admin._id}`, weddingId, detail: `template ${template.id}` });
    return NextResponse.json({ success: true, data: { weddingId } });
  } catch (error) {
    console.error("Assigning a design to a request failed:", error);
    return jsonError("Unable to assign the design.", 500);
  }
}

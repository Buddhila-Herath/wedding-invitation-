import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { countOwnedWeddings, findOwnedWedding, requireCouple } from "@/lib/server/couple-auth";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { latestPayment } from "@/lib/server/payments";
import { startWeddingSchema } from "@/lib/validations/couple";
import { defaultContentFor } from "@/lib/wedding/default-content";
import { eventTypeName, eventTypeOf, hasCoupleNames, isWedding, MAX_SITES_PER_ACCOUNT, organizerName } from "@/lib/wedding/events";
import { createSiteSlug, isDuplicateKey } from "@/lib/wedding/slug";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import CoupleAccount from "@/models/CoupleAccount";
import Wedding from "@/models/Wedding";

/** 409 telling the dashboard which names to ask for before this template can be chosen. */
function profileIncomplete(needs: string[]) {
  return NextResponse.json({
    success: false,
    error: needs.includes("groomName") ? "Add the groom's and bride's names to use a wedding template." : "Add your name to use this template.",
    code: "profile_incomplete",
    needs,
  }, { status: 409 });
}

/**
 * Picks the template the organizer wants to buy. Makes their (locked) invitation site the first time;
 * later it can change the choice only while no payment is waiting or approved. The event type, price
 * and access status always come from the template and the server, never from the request.
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const { couple } = auth;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = startWeddingSchema.safeParse(body.data);
    if (!parsed.success) return jsonError("Choose a template.", 400);
    const template = await findWeddingTemplate(parsed.data.templateId);
    if (!template) return jsonError("That template does not exist.", 404);
    await connectToDatabase();

    const existing = await findOwnedWedding(couple);
    // Hidden templates are no longer sold; only a site already on one may keep it.
    if (template.ownerCoupleId ? template.ownerCoupleId !== couple._id : template.isPublic === false && existing?.templateId !== template.id) return jsonError("That template is not available.", 404);

    const eventType = eventTypeOf(template);
    const custom = parsed.data.custom;
    if (custom && template.category !== "other") return jsonError("Custom event details belong to a custom event website.", 400);
    const wedding = isWedding(eventType);
    if (wedding && !hasCoupleNames(couple)) return profileIncomplete(["groomName", "brideName"]);
    if (!wedding && !organizerName(couple)) return profileIncomplete(["organizerName"]);

    const free = !template.price;
    const accessStatus = free ? "active" : "draft";
    const design = { template: template.theme, sections: template.sections, style: template.style ?? {} };
    // A draft cannot be edited yet, so its wording is still the defaults and may follow the new template.
    const content = defaultContentFor(template, template.inviteMessage ?? "");
    content.design = design;
    content.wishes = { ...content.wishes, enabled: true };
    const names = wedding
      ? { groomName: couple.groomName ?? "", brideName: couple.brideName ?? "" }
      : {
        eventTitle: custom?.eventName ?? eventTypeName(template),
        hostName: organizerName(couple),
        eventLabel: custom?.eventType ?? "",
        ...(custom ? { eventDescription: custom.description } : {}),
      };

    if (existing) {
      const status = existing.accessStatus ?? "active";
      if (status === "active" || status === "suspended") return jsonError("Your site is already unlocked. Change its design from the dashboard.", 409);
      if ((await latestPayment(existing._id))?.status === "pending") return jsonError("Your payment is being checked. You can change the template after it is reviewed.", 409);
      // Same kind of event: only the design follows the new template. A different kind: fresh default wording and title.
      const sameKind = eventTypeOf(existing) === eventType;
      const details = wedding
        ? { groomName: existing.groomName || names.groomName, brideName: existing.brideName || names.brideName }
        : { hostName: existing.hostName || organizerName(couple), eventTitle: (sameKind && existing.eventTitle) || eventTypeName(template), eventLabel: sameKind ? existing.eventLabel ?? "" : "", ...(custom ? names : {}) };
      const contentUpdate = sameKind ? { "content.design": design } : { content };
      await Wedding.updateOne({ _id: existing._id, coupleId: couple._id }, { $set: { templateId: template.id, eventType, accessStatus, ...contentUpdate, ...details }, $unset: { quotedPrice: 1 } });
      await audit({ action: "wedding_start", outcome: "success", actor: `account:${couple._id}`, weddingId: existing._id, detail: `template ${template.id}` });
      return NextResponse.json({ success: true, data: { weddingId: existing._id, accessStatus, eventType } });
    }

    // First release: one site per account. Ownership is Wedding.coupleId, so this limit can rise later.
    if (await countOwnedWeddings(couple._id) >= MAX_SITES_PER_ACCOUNT) return jsonError("Your invitation site already exists. Please reload.", 409);

    const id = randomUUID();
    const record = { _id: id, coupleId: couple._id, accessStatus, templateId: template.id, eventType, ...names, content };
    try {
      await Wedding.create({ ...record, slug: createSiteSlug({ eventType, ...names }) });
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      await Wedding.create({ ...record, slug: createSiteSlug({ eventType, ...names }) });
    }
    // Only link it when the account has none yet, so two quick clicks cannot make two sites.
    const linked = await CoupleAccount.updateOne({ _id: couple._id, weddingId: { $exists: false } }, { $set: { weddingId: id } });
    if (linked.modifiedCount !== 1) {
      await Wedding.deleteOne({ _id: id });
      return jsonError("Your invitation site already exists. Please reload.", 409);
    }
    await audit({ action: "wedding_start", outcome: "success", actor: `account:${couple._id}`, weddingId: id, detail: `template ${template.id}` });
    return NextResponse.json({ success: true, data: { weddingId: id, accessStatus, eventType } }, { status: 201 });
  } catch (error) {
    console.error("Starting an invitation site failed:", error);
    return jsonError("Unable to start your invitation site.", 500);
  }
}

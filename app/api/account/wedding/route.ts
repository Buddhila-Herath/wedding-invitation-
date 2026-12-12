import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { findOwnedWedding, requireCouple } from "@/lib/server/couple-auth";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { latestPayment } from "@/lib/server/payments";
import { startWeddingSchema } from "@/lib/validations/couple";
import { DEFAULT_WEDDING_CONTENT } from "@/lib/wedding/default-content";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import CoupleAccount from "@/models/CoupleAccount";
import Wedding from "@/models/Wedding";

const slugify = (value: string) => value.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Picks the template the couple wants to buy. Makes their (locked) wedding site the first time;
 * later it can change the choice only while no payment is waiting or approved.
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
    const free = !template.price;
    await connectToDatabase();

    const existing = await findOwnedWedding(couple);
    if (existing) {
      const status = existing.accessStatus ?? "active";
      if (status === "active" || status === "suspended") return jsonError("Your site is already unlocked. Change its design from the dashboard.", 409);
      if ((await latestPayment(existing._id))?.status === "pending") return jsonError("Your payment is being checked. You can change the template after it is reviewed.", 409);
      const design = { template: template.theme, sections: template.sections, style: template.style ?? {} };
      await Wedding.updateOne({ _id: existing._id, coupleId: couple._id }, { $set: { templateId: template.id, "content.design": design, accessStatus: free ? "active" : "draft" } });
      await audit({ action: "wedding_start", outcome: "success", actor: `account:${couple._id}`, weddingId: existing._id, detail: `template ${template.id}` });
      return NextResponse.json({ success: true, data: { weddingId: existing._id, accessStatus: free ? "active" : "draft" } });
    }

    const id = randomUUID();
    const content = structuredClone(DEFAULT_WEDDING_CONTENT);
    content.design = { template: template.theme, sections: template.sections, style: template.style ?? {} };
    const base = `${slugify(couple.groomName)}-${slugify(couple.brideName)}`.replace(/^-|-$/g, "") || "wedding";
    await Wedding.create({
      _id: id,
      slug: `${base}-${randomUUID().slice(0, 8)}`,
      coupleId: couple._id,
      accessStatus: free ? "active" : "draft",
      templateId: template.id,
      groomName: couple.groomName,
      brideName: couple.brideName,
      content,
    });
    // Only link it when the account has none yet, so two quick clicks cannot make two sites.
    const linked = await CoupleAccount.updateOne({ _id: couple._id, weddingId: { $exists: false } }, { $set: { weddingId: id } });
    if (linked.modifiedCount !== 1) {
      await Wedding.deleteOne({ _id: id });
      return jsonError("Your wedding site already exists. Please reload.", 409);
    }
    await audit({ action: "wedding_start", outcome: "success", actor: `account:${couple._id}`, weddingId: id, detail: `template ${template.id}` });
    return NextResponse.json({ success: true, data: { weddingId: id, accessStatus: free ? "active" : "draft" } }, { status: 201 });
  } catch (error) {
    console.error("Starting a couple wedding failed:", error);
    return jsonError("Unable to start your wedding site.", 500);
  }
}

import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { findOwnedWedding, requireCouple } from "@/lib/server/couple-auth";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { getPaymentSettings, latestPayment, paymentView } from "@/lib/server/payments";
import { allowRequest } from "@/lib/server/rate-limit";
import { accountProfileSchema } from "@/lib/validations/couple";
import { invalidMessage } from "@/lib/validations/plain-text";
import { eventTypeOf, organizerName } from "@/lib/wedding/events";
import { findWeddingTemplate } from "@/lib/wedding/templates";
import CoupleAccount from "@/models/CoupleAccount";

/** Everything the dashboard needs to show where the organizer is: account, site, payment. */
export async function GET() {
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const { couple } = auth;
    const wedding = await findOwnedWedding(couple);
    const [payment, template, settings] = await Promise.all([
      wedding ? latestPayment(wedding._id) : null,
      wedding?.templateId ? findWeddingTemplate(wedding.templateId) : null,
      getPaymentSettings(),
    ]);
    return NextResponse.json({
      success: true,
      data: {
        couple: {
          id: couple._id,
          groomName: couple.groomName ?? "",
          brideName: couple.brideName ?? "",
          organizerName: couple.organizerName ?? "",
          displayName: organizerName(couple),
          email: couple.email,
          phone: couple.phone ?? "",
        },
        wedding: wedding ? { id: wedding._id, slug: wedding.slug, templateId: wedding.templateId, eventType: eventTypeOf(wedding), accessStatus: wedding.accessStatus ?? "active" } : null,
        template: template ? {
          id: template.id,
          name: template.name,
          price: wedding?.quotedPrice ?? template.price ?? 0,
          category: template.category ?? "wedding",
          eventType: template.eventType ?? "wedding",
          eventLabel: wedding?.eventLabel || template.eventLabel || "",
        } : null,
        payment: payment ? paymentView(payment) : null,
        bank: settings,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reading the couple account failed:", error);
    return jsonError("Unable to load your account.", 500);
  }
}

/** The account holder updates their own names or phone. Nothing else about the account can change here. */
export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const { couple } = auth;
    if (!await allowRequest("account-profile", 30, 60 * 60_000, couple._id)) return jsonError("Too many changes. Try again later.", 429);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = accountProfileSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, "Please check the names and try again."), 400);
    const next = { ...couple, ...parsed.data };
    if (!organizerName(next)) return jsonError("Enter at least one name.", 400);
    if (Boolean(next.groomName?.trim()) !== Boolean(next.brideName?.trim())) return jsonError("Enter both the groom's and the bride's names.", 400);
    await connectToDatabase();
    await CoupleAccount.updateOne({ _id: couple._id }, { $set: parsed.data });
    await audit({ action: "account_profile", outcome: "success", actor: `account:${couple._id}`, detail: Object.keys(parsed.data).join(", ") });
    return NextResponse.json({ success: true, data: { couple: { groomName: next.groomName ?? "", brideName: next.brideName ?? "", organizerName: next.organizerName ?? "", displayName: organizerName(next), phone: next.phone ?? "" } } });
  } catch (error) {
    console.error("Updating the account profile failed:", error);
    return jsonError("Unable to update your details.", 500);
  }
}

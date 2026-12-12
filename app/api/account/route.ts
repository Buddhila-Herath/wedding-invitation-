import { NextResponse } from "next/server";
import { findOwnedWedding, requireCouple } from "@/lib/server/couple-auth";
import { jsonError } from "@/lib/server/http";
import { getPaymentSettings, latestPayment, paymentView } from "@/lib/server/payments";
import { findWeddingTemplate } from "@/lib/wedding/templates";

/** Everything the couple dashboard needs to show where the couple is: account, wedding, payment. */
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
        couple: { id: couple._id, groomName: couple.groomName, brideName: couple.brideName, email: couple.email, phone: couple.phone ?? "" },
        wedding: wedding ? { id: wedding._id, slug: wedding.slug, templateId: wedding.templateId, accessStatus: wedding.accessStatus ?? "active" } : null,
        template: template ? { id: template.id, name: template.name, price: template.price ?? 0, category: template.category ?? "" } : null,
        payment: payment ? paymentView(payment) : null,
        bank: settings,
      },
    });
  } catch (error) {
    console.error("Reading the couple account failed:", error);
    return jsonError("Unable to load your account.", 500);
  }
}

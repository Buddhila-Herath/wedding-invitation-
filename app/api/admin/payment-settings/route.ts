import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { getPaymentSettings } from "@/lib/server/payments";
import { paymentSettingsSchema } from "@/lib/validations/couple";
import { invalidMessage } from "@/lib/validations/plain-text";
import PaymentSettings from "@/models/PaymentSettings";

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    return NextResponse.json({ success: true, data: { settings: await getPaymentSettings() } });
  } catch (error) {
    console.error("Reading payment settings failed:", error);
    return jsonError("Unable to load payment settings.", 500);
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = paymentSettingsSchema.safeParse(body.data);
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, parsed.error.issues[0]?.message ?? "Bank details are invalid."), 400);
    await connectToDatabase();
    await PaymentSettings.updateOne({ _id: "primary" }, { $set: parsed.data }, { upsert: true });
    await audit({ action: "payment_settings", outcome: "success", actor: `admin:${auth.admin._id}` });
    return NextResponse.json({ success: true, data: { settings: await getPaymentSettings() } });
  } catch (error) {
    console.error("Saving payment settings failed:", error);
    return jsonError("Unable to save payment settings.", 500);
  }
}

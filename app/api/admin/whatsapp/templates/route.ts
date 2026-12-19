import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { adminWording } from "@/lib/server/whatsapp-queue";
import { builtInWording, cleanAdminWording, WHATSAPP_KINDS, WHATSAPP_PLACEHOLDERS } from "@/lib/i18n/whatsapp";
import { LANGUAGES } from "@/lib/i18n/messages";
import WhatsAppSettings from "@/models/WhatsAppSettings";

/** The admin's default WhatsApp wording, plus the built-in text each box falls back to. */
export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const defaults = Object.fromEntries(LANGUAGES.map((language) => [language, {
      invitation: { wedding: builtInWording(language, "invitation", true), event: builtInWording(language, "invitation", false) },
      reminder: { wedding: builtInWording(language, "reminder", true), event: builtInWording(language, "reminder", false) },
    }]));
    return NextResponse.json({ success: true, data: { wording: await adminWording(), defaults, placeholders: WHATSAPP_PLACEHOLDERS }, }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reading the WhatsApp wording failed:", error);
    return jsonError("Unable to load the WhatsApp wording.", 500);
  }
}

export async function PUT(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const cleaned = cleanAdminWording((body.data as { wording?: unknown } | null)?.wording);
    if (cleaned.error) return jsonError(cleaned.error, 400);
    // Every slot is written, so an emptied box really goes back to the built-in text.
    const wording = Object.fromEntries(LANGUAGES.map((language) => [language, Object.fromEntries(WHATSAPP_KINDS.map((kind) => [kind, cleaned.wording[language]?.[kind] ?? ""]))]));
    await connectToDatabase();
    await WhatsAppSettings.updateOne({ _id: "primary" }, { $set: { wording } }, { upsert: true });
    await audit({ action: "whatsapp_wording", outcome: "success", actor: `admin:${auth.admin._id}` });
    return NextResponse.json({ success: true, data: { wording: cleaned.wording } });
  } catch (error) {
    console.error("Saving the WhatsApp wording failed:", error);
    return jsonError("Unable to save the WhatsApp wording.", 500);
  }
}

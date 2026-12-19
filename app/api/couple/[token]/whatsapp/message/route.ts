import { NextResponse } from "next/server";
import { findCoupleWedding } from "@/lib/server/couple";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { adminWording, SITE_WORDING_FIELDS, type QueueSite } from "@/lib/server/whatsapp-queue";
import { chooseWording, cleanWording, WHATSAPP_PLACEHOLDERS, wordingProblem } from "@/lib/i18n/whatsapp";
import { isWedding } from "@/lib/wedding/events";
import Wedding from "@/models/Wedding";

type RouteContext = { params: Promise<{ token: string }> };
const gone = () => jsonError("This link is not active. Ask your planner for a new one.", 404);

/**
 * The couple's own WhatsApp wording for their guests. An empty box means "use the platform's wording",
 * which is also returned so the editor can show what would be sent without it.
 */
export async function GET(request: Request, { params }: RouteContext) {
  void request.url;
  try {
    const found = await findCoupleWedding((await params).token);
    if (!found) return gone();
    await connectToDatabase();
    const site = await Wedding.findById(found._id).select(SITE_WORDING_FIELDS).lean<QueueSite>();
    if (!site) return gone();
    const admin = await adminWording();
    const wedding = isWedding(site);
    const inherited = (kind: "invitation" | "reminder") => chooseWording({ kind, language: site.language, wedding, admin });
    return NextResponse.json({
      success: true,
      data: {
        invitation: site.whatsappInvitationText ?? "",
        reminder: site.whatsappReminderText ?? "",
        inherited: { invitation: inherited("invitation"), reminder: inherited("reminder") },
        placeholders: WHATSAPP_PLACEHOLDERS,
        // What the preview needs to fill in the names.
        site: { eventType: site.eventType, eventLabel: site.eventLabel, groomName: site.groomName, brideName: site.brideName, eventTitle: site.eventTitle, hostName: site.hostName, language: site.language },
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reading the couple's WhatsApp wording failed:", error);
    return jsonError("Unable to load the WhatsApp wording.", 500);
  }
}

export async function PUT(request: Request, { params }: RouteContext) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const found = await findCoupleWedding((await params).token);
    if (!found) return gone();
    const body = await readJson(request);
    if (body.error) return body.error;
    const input = (body.data ?? {}) as { invitation?: unknown; reminder?: unknown };
    const update: Record<string, string> = {};
    for (const [field, key] of [["invitation", "whatsappInvitationText"], ["reminder", "whatsappReminderText"]] as const) {
      const value = input[field];
      if (value === undefined) continue;
      if (typeof value !== "string") return jsonError("Write the message as text.", 400);
      // Empty = go back to the platform's wording.
      if (!value.trim()) { update[key] = ""; continue; }
      const problem = wordingProblem(value);
      if (problem) return jsonError(problem, 400);
      update[key] = cleanWording(value);
    }
    if (!Object.keys(update).length) return jsonError("Nothing to save.", 400);
    await connectToDatabase();
    // The wedding is the one this link or account owns, never one named in the request.
    await Wedding.updateOne({ _id: found._id }, { $set: update });
    return NextResponse.json({ success: true, data: update });
  } catch (error) {
    console.error("Saving the couple's WhatsApp wording failed:", error);
    return jsonError("Unable to save the WhatsApp wording.", 500);
  }
}

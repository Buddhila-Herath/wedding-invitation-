import { findCoupleWedding } from "@/lib/server/couple";
import { jsonError, verifySameOrigin } from "@/lib/server/http";
import { sendInvitationByWhatsApp } from "@/lib/server/whatsapp";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const wedding = await findCoupleWedding((await params).token);
    if (!wedding) return jsonError("This link is not active. Ask your planner for a new one.", 404);
    return await sendInvitationByWhatsApp(request, wedding._id);
  } catch (error) {
    console.error("Sending the couple's WhatsApp invitation failed:", error);
    return jsonError("Unable to send on WhatsApp.", 500);
  }
}

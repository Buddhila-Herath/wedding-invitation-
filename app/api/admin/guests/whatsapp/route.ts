import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { sendInvitationByWhatsApp } from "@/lib/server/whatsapp";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const weddingId = new URL(request.url).searchParams.get("weddingId") ?? "primary";
    if (!/^[A-Za-z0-9-]{1,80}$/.test(weddingId)) return jsonError("Wedding site not found.", 404);
    return await sendInvitationByWhatsApp(request, weddingId);
  } catch (error) {
    console.error("Sending on WhatsApp failed:", error);
    return jsonError("Unable to send on WhatsApp.", 500);
  }
}

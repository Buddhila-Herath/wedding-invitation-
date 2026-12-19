import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { queueStatus, readSession } from "@/lib/server/whatsapp-queue";
import { whatsAppProvider } from "@/lib/server/whatsapp";
import WhatsAppSession from "@/models/WhatsAppSession";
import { z } from "zod";

/** A scanned QR code logs the number in, so it is shown only to the signed-in admin, never cached, and only while fresh. */
const QR_FRESH_MS = 90_000;

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const [session, status] = await Promise.all([readSession(), queueStatus(null, true)]);
    const fresh = session?.state === "qr" && session.qr && session.qrAt && Date.now() - new Date(session.qrAt).getTime() < QR_FRESH_MS;
    const qr = fresh && status.connected === false ? await QRCode.toDataURL(session!.qr!, { margin: 1, width: 280 }) : null;
    return NextResponse.json({ success: true, data: { provider: whatsAppProvider(), ...status, qr } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reading the WhatsApp connection failed:", error);
    return jsonError("Unable to load the WhatsApp connection.", 500);
  }
}

const commandSchema = z.object({ action: z.enum(["pause", "resume", "logout"]) }).strict();

/** Asks the worker to pause, resume or log out. The worker does it within a few seconds. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = commandSchema.safeParse(body.data);
    if (!parsed.success) return jsonError("Choose pause, resume or log out.", 400);
    const session = await readSession();
    if (!session?.heartbeatAt || Date.now() - new Date(session.heartbeatAt).getTime() > 60_000) return jsonError("The WhatsApp sending worker is not running.", 409);
    await connectToDatabase();
    await WhatsAppSession.updateOne({ _id: "primary" }, { command: parsed.data.action });
    await audit({ action: "whatsapp_command", outcome: "success", actor: `admin:${auth.admin._id}`, detail: parsed.data.action });
    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    console.error("Sending a WhatsApp command failed:", error);
    return jsonError("Unable to send that to the WhatsApp worker.", 500);
  }
}

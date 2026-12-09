import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { encryptSecret, newTotpSecret, totpUri } from "@/lib/server/totp";
import Admin from "@/models/Admin";

/** Starts two-step sign-in set-up: makes a secret to scan. Nothing is switched on until a code is confirmed. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    await connectToDatabase();
    const current = await Admin.findById(auth.admin._id).select("totpEnabled").lean<{ totpEnabled?: boolean }>();
    if (current?.totpEnabled) return jsonError("Two-step sign-in is already on. Turn it off first to set it up again.", 409);
    const secret = newTotpSecret();
    await Admin.updateOne({ _id: auth.admin._id }, { totpPendingSecret: encryptSecret(secret) });
    const uri = totpUri(secret, auth.admin.email, "Wedding Admin");
    return NextResponse.json({ success: true, data: { secret, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Starting two-step set-up failed:", error);
    return jsonError("Unable to start set-up.", 500);
  }
}

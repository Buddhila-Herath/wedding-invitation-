import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { z } from "zod";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowFor } from "@/lib/server/rate-limit";
import { decryptSecret, hashRecoveryCode, matchTotp, newRecoveryCodes } from "@/lib/server/totp";
import Admin from "@/models/Admin";

const schema = z.object({ code: z.string().trim().regex(/^\d{6}$/) }).strict();

/** Confirms the scanned secret with a real code, then switches two-step sign-in on and returns the recovery codes once. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = schema.safeParse(body.data);
    if (!parsed.success) return jsonError("Enter the 6-digit code.", 400);
    if (!await allowFor("2fa-enable", String(auth.admin._id), 10, 15 * 60_000)) return jsonError("Too many attempts. Try again later.", 429);

    await connectToDatabase();
    const admin = await Admin.findById(auth.admin._id).select("+totpPendingSecret totpEnabled").lean<{ totpPendingSecret?: string; totpEnabled?: boolean }>();
    if (!admin?.totpPendingSecret || admin.totpEnabled) return jsonError("Start set-up first.", 409);
    const step = matchTotp(decryptSecret(admin.totpPendingSecret), parsed.data.code);
    if (!step) return jsonError("That code is not right. Check the time on your phone and try again.", 400);

    const codes = newRecoveryCodes();
    await Admin.updateOne({ _id: auth.admin._id }, {
      totpEnabled: true, totpSecret: admin.totpPendingSecret, totpLastStep: step,
      recoveryCodeHashes: codes.map(hashRecoveryCode), $unset: { totpPendingSecret: 1 },
    });
    await audit({ action: "2fa_enable", outcome: "success", actor: `admin:${auth.admin._id}` });
    return NextResponse.json({ success: true, data: { recoveryCodes: codes } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Turning on two-step sign-in failed:", error);
    return jsonError("Unable to turn on two-step sign-in.", 500);
  }
}

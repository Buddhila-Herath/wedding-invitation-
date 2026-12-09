import { compare } from "bcryptjs";
import { audit } from "@/lib/server/audit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { revokeOtherSessions } from "@/lib/server/auth";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowFor } from "@/lib/server/rate-limit";
import { decryptSecret, matchTotp } from "@/lib/server/totp";
import Admin from "@/models/Admin";

const schema = z.object({ password: z.string().min(1).max(200), code: z.string().trim().regex(/^\d{6}$/) }).strict();

/** Needs the password and a current code, so a stolen session alone cannot remove the second step. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = schema.safeParse(body.data);
    if (!parsed.success) return jsonError("Enter your password and the 6-digit code.", 400);
    if (!await allowFor("2fa-disable", String(auth.admin._id), 5, 15 * 60_000)) return jsonError("Too many attempts. Try again later.", 429);

    await connectToDatabase();
    const admin = await Admin.findById(auth.admin._id).select("+password +totpSecret +totpLastStep totpEnabled").lean<{ password: string; totpSecret?: string; totpLastStep?: number; totpEnabled?: boolean }>();
    if (!admin?.totpEnabled || !admin.totpSecret) return jsonError("Two-step sign-in is not on.", 409);
    if (!await compare(parsed.data.password, admin.password) || !matchTotp(decryptSecret(admin.totpSecret), parsed.data.code, admin.totpLastStep ?? 0)) {
      await audit({ action: "2fa_disable", outcome: "failure", actor: `admin:${auth.admin._id}`, detail: "wrong password or code" });
      return jsonError("The password or code is not right.", 401);
    }
    await Admin.updateOne({ _id: auth.admin._id }, { totpEnabled: false, totpLastStep: 0, recoveryCodeHashes: [], $unset: { totpSecret: 1, totpPendingSecret: 1 } });
    await revokeOtherSessions(String(auth.admin._id), auth.admin.sessionId);
    await audit({ action: "2fa_disable", outcome: "success", actor: `admin:${auth.admin._id}` });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Turning off two-step sign-in failed:", error);
    return jsonError("Unable to turn off two-step sign-in.", 500);
  }
}

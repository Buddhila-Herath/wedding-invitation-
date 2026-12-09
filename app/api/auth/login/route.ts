import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { audit } from "@/lib/server/audit";
import { createAdminSession } from "@/lib/server/auth";
import { connectToDatabase } from "@/lib/server/mongodb";
import { emailActor } from "@/lib/server/audit";
import { allowLoginAttempt, clientAddress } from "@/lib/server/rate-limit";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { decryptSecret, hashRecoveryCode, looksLikeRecoveryCode, matchTotp } from "@/lib/server/totp";
import { loginSchema } from "@/lib/validations/auth";
import Admin from "@/models/Admin";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  const parsedBody = await readJson(request);
  if (parsedBody.error) return parsedBody.error;

  const parsed = loginSchema.safeParse(parsedBody.data);
  if (!parsed.success) return jsonError("Invalid email or password.", 400);

  try {
    if (!await allowLoginAttempt(parsed.data.email, await clientAddress())) {
      await audit({ action: "login_locked", outcome: "blocked", actor: emailActor(parsed.data.email) });
      return jsonError("Too many login attempts. Try again in 15 minutes.", 429);
    }

    await connectToDatabase();
    const admin = await Admin.findOne({ email: parsed.data.email }).select("+password +totpSecret +totpLastStep +recoveryCodeHashes");
    const validPassword = admin
      ? await compare(parsed.data.password, admin.password)
      : await compare(parsed.data.password, "$2b$12$invalid.hash.to.equalize.login.timing");

    if (!admin || !validPassword) {
      await audit({ action: "login", outcome: "failure", actor: emailActor(parsed.data.email), detail: "wrong email or password" });
      return jsonError("Invalid email or password.", 401);
    }

    if (admin.totpEnabled) {
      const code = parsed.data.code ?? "";
      // Only someone who already knows the password is told a code is needed.
      if (!code) return NextResponse.json({ success: false, error: "Enter the 6-digit code from your authenticator app.", needsCode: true }, { status: 401 });
      let accepted = false;
      if (looksLikeRecoveryCode(code)) {
        const hash = hashRecoveryCode(code);
        // Each recovery code works once.
        const used = await Admin.updateOne({ _id: admin._id, recoveryCodeHashes: hash }, { $pull: { recoveryCodeHashes: hash } });
        accepted = used.modifiedCount === 1;
      } else {
        const step = matchTotp(decryptSecret(admin.totpSecret), code, admin.totpLastStep ?? 0);
        // The step is stored so the same code cannot be used twice.
        if (step) accepted = (await Admin.updateOne({ _id: admin._id, totpLastStep: { $lt: step } }, { totpLastStep: step })).modifiedCount === 1;
      }
      if (!accepted) await audit({ action: "login_code", outcome: "failure", actor: `admin:${admin.id}` });
      if (!accepted) return NextResponse.json({ success: false, error: "That code is not right or has expired.", needsCode: true }, { status: 401 });
    }

    await createAdminSession(admin.id);
    await audit({ action: "login", outcome: "success", actor: `admin:${admin.id}`, detail: admin.totpEnabled ? "with two-step code" : "password only" });
    return NextResponse.json({
      success: true,
      data: { admin: { id: admin.id, name: admin.name, email: admin.email } },
    });
  } catch (error) {
    console.error("Admin login failed:", error);
    return jsonError("Unable to complete login.", 500);
  }
}

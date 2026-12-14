import { after, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { passwordChangedMail } from "@/lib/mail-messages";
import { audit, emailActor } from "@/lib/server/audit";
import { createCoupleSession, revokeCoupleSessions } from "@/lib/server/couple-auth";
import { emailEnabled } from "@/lib/server/email";
import { checkCode, forgetCode, sendCode } from "@/lib/server/email-check";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { mailAddress } from "@/lib/server/mail";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowFor, allowRequest } from "@/lib/server/rate-limit";
import { resetPasswordSchema, resetRequestSchema } from "@/lib/validations/couple";
import CoupleAccount from "@/models/CoupleAccount";

/**
 * Without a code: emails one, if the email has an account. With a code: sets the new password.
 * The first step answers the same either way, so it cannot be used to find out who has an account.
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  const body = await readJson(request);
  if (body.error) return body.error;
  const second = typeof body.data === "object" && body.data !== null && "code" in body.data;
  const change = second ? resetPasswordSchema.safeParse(body.data) : undefined;
  const ask = second ? undefined : resetRequestSchema.safeParse(body.data);
  const issue = (change ?? ask)?.error?.issues[0];
  if (issue) return jsonError(issue.message, 400);
  if (!emailEnabled()) return jsonError("Passwords cannot be reset online yet. Please contact us.", 503);
  try {
    if (!await allowRequest("password-reset", 20, 60 * 60_000)) return jsonError("Too many tries. Try again later.", 429);
    await connectToDatabase();
    const email = (change ?? ask)!.data!.email;
    if (!change) {
      if (!await allowFor("reset-code", email, 5, 60 * 60_000)) return jsonError("Too many codes were sent to this email. Try again in an hour.", 429);
      // After the reply, so the time taken does not reveal whether the account exists.
      after(async () => {
        if (await CoupleAccount.exists({ email, status: { $ne: "blocked" } })) await sendCode(email, "reset");
      });
      return NextResponse.json({ success: true, data: null }, { status: 202 });
    }
    const { code, password } = change.data!;
    const account = await checkCode(email, code, "reset") ? await CoupleAccount.findOne({ email, status: { $ne: "blocked" } }).select("_id").lean<{ _id: string }>() : null;
    if (!account) return jsonError("That code is wrong or has expired.", 400);
    await CoupleAccount.updateOne({ _id: account._id }, { passwordHash: await hash(password, 12) });
    await forgetCode(email, "reset");
    // Whoever was signed in with the old password is signed out; this browser gets a new session.
    await revokeCoupleSessions(account._id);
    await createCoupleSession(account._id);
    await mailAddress(email, passwordChangedMail);
    await audit({ action: "password_reset", outcome: "success", actor: `account:${account._id}`, detail: emailActor(email) });
    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    console.error("Resetting a password failed:", error);
    return jsonError("Unable to reset the password.", 500);
  }
}

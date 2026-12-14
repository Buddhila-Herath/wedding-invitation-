import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { emailEnabled } from "@/lib/server/email";
import { checkCode, domainAcceptsMail, forgetCode, sendCode } from "@/lib/server/email-check";
import { welcomeMail } from "@/lib/mail-messages";
import { mailCouple } from "@/lib/server/mail";
import { audit, emailActor } from "@/lib/server/audit";
import { createCoupleSession } from "@/lib/server/couple-auth";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowFor, allowRequest, registerLimit } from "@/lib/server/rate-limit";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { coupleRegisterSchema } from "@/lib/validations/couple";
import { MARKUP_MESSAGE } from "@/lib/validations/plain-text";
import CoupleAccount from "@/models/CoupleAccount";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  const body = await readJson(request);
  if (body.error) return body.error;
  const parsed = coupleRegisterSchema.safeParse(body.data);
  if (!parsed.success) {
    const issue = parsed.error.issues.find((item) => item.message === MARKUP_MESSAGE) ?? parsed.error.issues[0];
    return jsonError(issue?.message && !/^(Invalid|Too|Unrecognized)/.test(issue.message) ? issue.message : "Please check the details and try again.", 400);
  }
  try {
    const { groomName, brideName, organizerName, email, password, phone, code } = parsed.data;
    // Ten sign-ups per hour from one address is far more than a real organizer needs. Typing the code
    // back is not a new sign-up; wrong codes are counted on the code itself.
    if (!code && !await allowRequest("couple-register", registerLimit(), 60 * 60_000)) return jsonError("Too many sign-ups from this address. Try again later.", 429);
    if (code && !await allowRequest("couple-code", 60, 60 * 60_000)) return jsonError("Too many tries. Try again later.", 429);
    await connectToDatabase();
    if (await CoupleAccount.exists({ email })) {
      await audit({ action: "couple_register", outcome: "failure", actor: emailActor(email), detail: "email already registered" });
      return jsonError("An account with this email already exists. Please sign in.", 409);
    }
    if (!await domainAcceptsMail(email)) return jsonError("That email address cannot receive mail. Please check the spelling.", 400);
    // The code step needs email sending to be set up; until then accounts are created at once.
    if (emailEnabled()) {
      if (!code) {
        if (!await allowFor("signup-code", email, 5, 60 * 60_000)) return jsonError("Too many codes were sent to this email. Try again in an hour.", 429);
        if (!await sendCode(email, "signup")) return jsonError("We could not send the code. Check the email address and try again.", 502);
        return NextResponse.json({ success: true, data: { needsCode: true } }, { status: 202 });
      }
      if (!await checkCode(email, code, "signup")) return jsonError("That code is wrong or has expired.", 400);
      await forgetCode(email, "signup");
    }
    const id = randomUUID();
    await CoupleAccount.create({ _id: id, groomName, brideName, organizerName, email, phone, passwordHash: await hash(password, 12) });
    await createCoupleSession(id);
    await mailCouple(String(id), welcomeMail);
    await audit({ action: "couple_register", outcome: "success", actor: `account:${id}` });
    return NextResponse.json({ success: true, data: { couple: { id, groomName, brideName, organizerName, email } } }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return jsonError("An account with this email already exists. Please sign in.", 409);
    console.error("Couple sign-up failed:", error);
    return jsonError("Unable to create the account.", 500);
  }
}

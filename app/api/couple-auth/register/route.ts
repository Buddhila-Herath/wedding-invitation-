import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { audit, emailActor } from "@/lib/server/audit";
import { createCoupleSession } from "@/lib/server/couple-auth";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowRequest, registerLimit } from "@/lib/server/rate-limit";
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
    // Ten sign-ups per hour from one address is far more than a real organizer needs.
    if (!await allowRequest("couple-register", registerLimit(), 60 * 60_000)) return jsonError("Too many sign-ups from this address. Try again later.", 429);
    await connectToDatabase();
    const { groomName, brideName, organizerName, email, password, phone } = parsed.data;
    if (await CoupleAccount.exists({ email })) {
      await audit({ action: "couple_register", outcome: "failure", actor: emailActor(email), detail: "email already registered" });
      return jsonError("An account with this email already exists. Please sign in.", 409);
    }
    const id = randomUUID();
    await CoupleAccount.create({ _id: id, groomName, brideName, organizerName, email, phone, passwordHash: await hash(password, 12) });
    await createCoupleSession(id);
    await audit({ action: "couple_register", outcome: "success", actor: `account:${id}` });
    return NextResponse.json({ success: true, data: { couple: { id, groomName, brideName, organizerName, email } } }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) return jsonError("An account with this email already exists. Please sign in.", 409);
    console.error("Couple sign-up failed:", error);
    return jsonError("Unable to create the account.", 500);
  }
}

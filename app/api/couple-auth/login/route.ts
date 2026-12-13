import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { audit, emailActor } from "@/lib/server/audit";
import { createCoupleSession } from "@/lib/server/couple-auth";
import { connectToDatabase } from "@/lib/server/mongodb";
import { allowLoginAttempt, clientAddress } from "@/lib/server/rate-limit";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { coupleLoginSchema } from "@/lib/validations/couple";
import CoupleAccount from "@/models/CoupleAccount";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  const body = await readJson(request);
  if (body.error) return body.error;
  const parsed = coupleLoginSchema.safeParse(body.data);
  if (!parsed.success) return jsonError("Invalid email or password.", 400);
  try {
    if (!await allowLoginAttempt(`couple:${parsed.data.email}`, await clientAddress())) {
      await audit({ action: "login_locked", outcome: "blocked", actor: emailActor(parsed.data.email), detail: "couple sign-in" });
      return jsonError("Too many sign-in attempts. Try again in 15 minutes.", 429);
    }
    await connectToDatabase();
    const couple = await CoupleAccount.findOne({ email: parsed.data.email }).select("+passwordHash groomName brideName organizerName email status");
    // Compare even when there is no account, so the reply time does not reveal which emails exist.
    const valid = await compare(parsed.data.password, couple?.passwordHash ?? "$2b$12$invalid.hash.to.equalize.login.timing");
    if (!couple || !valid) {
      await audit({ action: "couple_login", outcome: "failure", actor: emailActor(parsed.data.email) });
      return jsonError("Invalid email or password.", 401);
    }
    if (couple.status !== "active") {
      await audit({ action: "couple_login", outcome: "blocked", actor: `account:${couple.id}` });
      return jsonError("This account is suspended. Please contact us.", 403);
    }
    await createCoupleSession(couple.id);
    await audit({ action: "couple_login", outcome: "success", actor: `account:${couple.id}` });
    return NextResponse.json({ success: true, data: { couple: { id: couple.id, groomName: couple.groomName, brideName: couple.brideName, organizerName: couple.organizerName, email: couple.email } } });
  } catch (error) {
    console.error("Couple sign-in failed:", error);
    return jsonError("Unable to sign in.", 500);
  }
}

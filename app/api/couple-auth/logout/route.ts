import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { clearCoupleSession, getAuthenticatedCouple } from "@/lib/server/couple-auth";
import { jsonError, verifySameOrigin } from "@/lib/server/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  const couple = await getAuthenticatedCouple();
  await clearCoupleSession();
  if (couple) await audit({ action: "couple_logout", outcome: "success", actor: `account:${couple._id}` });
  return NextResponse.json({ success: true });
}

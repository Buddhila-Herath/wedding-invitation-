import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { clearAdminSession, getAuthenticatedAdmin } from "@/lib/server/auth";
import { jsonError, verifySameOrigin } from "@/lib/server/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  const admin = await getAuthenticatedAdmin();
  await clearAdminSession();
  if (admin) await audit({ action: "logout", outcome: "success", actor: `admin:${admin._id}` });
  return NextResponse.json({ success: true });
}

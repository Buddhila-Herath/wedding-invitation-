import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { revokeOtherSessions } from "@/lib/server/auth";
import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";

/** "Sign out everywhere else": ends every other browser's session at once. */
export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    await revokeOtherSessions(String(auth.admin._id), auth.admin.sessionId);
    await audit({ action: "sessions_revoke", outcome: "success", actor: `admin:${auth.admin._id}` });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Signing out other sessions failed:", error);
    return jsonError("Unable to sign out other sessions.", 500);
  }
}

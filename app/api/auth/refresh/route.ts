import { NextResponse } from "next/server";
import { dropSessionCookies, refreshAdminSession } from "@/lib/server/auth";
import { getAppUrl } from "@/lib/server/app-url";
import { jsonError, verifySameOrigin } from "@/lib/server/http";
import { allowRequest } from "@/lib/server/rate-limit";

/** For scripts: swap the refresh token for fresh tokens. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    if (!await allowRequest("refresh", 60, 15 * 60_000)) return jsonError("Too many attempts. Try again later.", 429);
    if (await refreshAdminSession()) return NextResponse.json({ success: true });
    await dropSessionCookies();
    return jsonError("Please sign in again.", 401);
  } catch (error) {
    console.error("Refreshing the admin session failed:", error);
    return jsonError("Unable to refresh the session.", 500);
  }
}

/** For page loads: refresh, then go back to the admin page that was asked for. */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("next") ?? "";
  // Only admin pages on this site; never an address on another site.
  const next = /^\/admin(\/[A-Za-z0-9._~-]*)*$/.test(asked) ? asked : "/admin";
  const origin = getAppUrl(request).origin;
  try {
    if (await allowRequest("refresh", 60, 15 * 60_000) && await refreshAdminSession()) {
      return NextResponse.redirect(new URL(next, origin));
    }
    await dropSessionCookies();
  } catch (error) {
    console.error("Refreshing the admin session failed:", error);
  }
  return NextResponse.redirect(new URL("/admin/login", origin));
}

import { NextResponse } from "next/server";
import { pushConfigured, vapidPublicKey } from "@/lib/server/push";

/** The public VAPID key browsers need to subscribe. Public by design; empty when push is not set up. */
export async function GET() {
  return NextResponse.json({ success: true, data: { enabled: pushConfigured(), publicKey: pushConfigured() ? vapidPublicKey() : "" } }, { headers: { "Cache-Control": "no-store" } });
}

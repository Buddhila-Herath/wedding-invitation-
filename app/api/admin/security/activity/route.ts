import { NextResponse } from "next/server";
import { jsonError, requireAdmin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import AuditEvent from "@/models/AuditEvent";

/** The latest security events, newest first. */
export async function GET(request: Request) {
  void request.url;
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    await connectToDatabase();
    const events = await AuditEvent.find().sort({ at: -1 }).limit(50).lean<{ _id: unknown; at: Date; actor: string; action: string; outcome: string; weddingId?: string; ip?: string; detail?: string }[]>();
    return NextResponse.json({ success: true, data: { events: events.map(({ _id, at, actor, action, outcome, ip, detail }) => ({ id: String(_id), at, actor, action, outcome, ip, detail })) } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reading security activity failed:", error);
    return jsonError("Unable to load activity.", 500);
  }
}

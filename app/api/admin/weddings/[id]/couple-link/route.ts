import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { createInvitationToken, hashInvitationToken } from "@/lib/guests/token";
import { getAppUrl } from "@/lib/server/app-url";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import Wedding from "@/models/Wedding";

type RouteContext = { params: Promise<{ id: string }> };

/** POST makes a new link (the old one stops working); DELETE switches access off. */
async function change(request: Request, { params }: RouteContext, token: string | null) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    await connectToDatabase();
    const result = await Wedding.updateOne(
      { _id: id },
      token ? { coupleAccessHash: hashInvitationToken(token) } : { $unset: { coupleAccessHash: 1 } },
      { timestamps: false },
    );
    if (!result.matchedCount) return jsonError("Wedding site not found.", 404);
    await audit({ action: token ? "couple_link_create" : "couple_link_revoke", outcome: "success", actor: `admin:${auth.admin._id}`, weddingId: id });
    return NextResponse.json({ success: true, data: { url: token ? new URL(`/couple/${token}`, getAppUrl(request)).toString() : "" } });
  } catch (error) {
    console.error("Changing couple access failed:", error);
    return jsonError("Unable to change the couple link.", 500);
  }
}

export async function POST(request: Request, context: RouteContext) {
  return change(request, context, createInvitationToken());
}

export async function DELETE(request: Request, context: RouteContext) {
  return change(request, context, null);
}

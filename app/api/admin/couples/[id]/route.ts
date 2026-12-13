import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { revokeCoupleSessions } from "@/lib/server/couple-auth";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { coupleStatusSchema } from "@/lib/validations/couple";
import CoupleAccount from "@/models/CoupleAccount";

/** Block or unblock a couple account. Blocking signs them out everywhere at once. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/.test(id)) return jsonError("Account not found.", 404);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = coupleStatusSchema.safeParse(body.data);
    if (!parsed.success) return jsonError("Choose active or blocked.", 400);
    await connectToDatabase();
    const updated = await CoupleAccount.updateOne({ _id: id }, { $set: { status: parsed.data.status } });
    if (updated.matchedCount !== 1) return jsonError("Account not found.", 404);
    if (parsed.data.status === "blocked") await revokeCoupleSessions(id);
    await audit({ action: parsed.data.status === "blocked" ? "couple_block" : "couple_unblock", outcome: "success", actor: `admin:${auth.admin._id}`, detail: `account ${id}` });
    return NextResponse.json({ success: true, data: { id, status: parsed.data.status } });
  } catch (error) {
    console.error("Updating couple account failed:", error);
    return jsonError("Unable to update the account.", 500);
  }
}

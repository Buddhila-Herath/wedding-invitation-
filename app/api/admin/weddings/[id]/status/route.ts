import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { audit } from "@/lib/server/audit";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { notifyCouple } from "@/lib/server/notify";
import Wedding from "@/models/Wedding";

/**
 * Suspends a live wedding site (hidden from the public and guests, the couple cannot edit) or
 * brings a suspended one back. It never unlocks an unpaid site: only "suspended" can go back to "active".
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    const body = await readJson(request);
    if (body.error) return body.error;
    const status = (body.data as { status?: unknown } | null)?.status;
    if (status !== "suspended" && status !== "active") return jsonError("Choose suspended or active.", 400);
    await connectToDatabase();
    // Live sites are "active" or (older ones) have no status at all.
    const from = status === "suspended" ? { $or: [{ accessStatus: "active" }, { accessStatus: { $exists: false } }, { accessStatus: null }] } : { accessStatus: "suspended" };
    const wedding = await Wedding.findOneAndUpdate({ _id: id, ...from }, { $set: { accessStatus: status } }, { returnDocument: "after" }).select("slug coupleId accessStatus").lean<{ slug?: string; coupleId?: string; accessStatus: string }>();
    if (!wedding) return jsonError(status === "suspended" ? "Only a live site can be suspended." : "This site is not suspended.", 409);
    await audit({ action: status === "suspended" ? "wedding_suspend" : "wedding_reactivate", outcome: "success", actor: `admin:${auth.admin._id}`, weddingId: id });
    await notifyCouple(wedding.coupleId, status === "suspended" ? "site.suspended" : "site.reactivated", {});
    revalidateTag("wedding-metadata", { expire: 0 });
    if (wedding.slug) revalidateTag(`wedding-site-${wedding.slug}`, { expire: 0 });
    return NextResponse.json({ success: true, data: { id, accessStatus: wedding.accessStatus } });
  } catch (error) {
    console.error("Changing a wedding site's status failed:", error);
    return jsonError("Unable to change the site's status.", 500);
  }
}

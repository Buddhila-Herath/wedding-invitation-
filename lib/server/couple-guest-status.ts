import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import { guestRecordFilter } from "@/lib/guests/scope";
import { audit } from "@/lib/server/audit";
import type { CoupleWedding } from "@/lib/server/couple";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, safeGuest } from "@/lib/server/http";
import Guest from "@/models/Guest";

/**
 * A couple switches one guest's link off ("revoked": the link shows "not found") or on again.
 * The guest is looked up inside the couple's own wedding only, so another couple's guest ID finds nothing.
 */
export async function setCoupleGuestStatus(wedding: CoupleWedding | null, id: string, status: "active" | "revoked") {
  try {
    if (!wedding || !isValidObjectId(id)) return jsonError("Guest not found.", 404);
    await connectToDatabase();
    const guest = await Guest.findOneAndUpdate(guestRecordFilter(id, wedding._id), { invitationStatus: status }, { returnDocument: "after" }).lean();
    if (!guest) return jsonError("Guest not found.", 404);
    await audit({ action: status === "revoked" ? "guest_revoke" : "guest_reactivate", outcome: "success", actor: wedding.viaAccount ? `couple:${wedding._id}` : `couple-link:${wedding._id}`, weddingId: wedding._id });
    return NextResponse.json({ success: true, data: { guest: safeGuest(guest as Record<string, unknown>) } });
  } catch (error) {
    console.error("Changing a guest's link failed:", error);
    return jsonError("Unable to change the invitation link.", 500);
  }
}

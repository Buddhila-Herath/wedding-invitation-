import { findCoupleWedding } from "@/lib/server/couple";
import { exportGuests } from "@/lib/server/export-guests";
import { audit } from "@/lib/server/audit";
import { jsonError } from "@/lib/server/http";

export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  void request.url;
  try {
    const wedding = await findCoupleWedding((await params).token);
    if (wedding) await audit({ action: "guests_export", outcome: "success", actor: `couple:${wedding._id}`, weddingId: wedding._id });
    return wedding ? await exportGuests(wedding._id) : jsonError("This link is not active. Ask your planner for a new one.", 404);
  } catch (error) {
    console.error("Exporting the couple's guests failed:", error);
    return jsonError("Unable to export guests.", 500);
  }
}

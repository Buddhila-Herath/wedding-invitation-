import { findCoupleWedding } from "@/lib/server/couple";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { importGuests } from "@/lib/server/import-guests";
import { audit } from "@/lib/server/audit";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const wedding = await findCoupleWedding((await params).token);
    if (!wedding) return jsonError("This link is not active. Ask your planner for a new one.", 404);
    const body = await readJson(request);
    if (body.error) return body.error;
    const result = await importGuests(request, wedding._id, (body.data as { csv?: unknown } | null)?.csv, 1000);
    if (result.status === 201) await audit({ action: "guests_import", outcome: "success", actor: `couple:${wedding._id}`, weddingId: wedding._id });
    return result;
  } catch (error) {
    console.error("Importing the couple's guests failed:", error);
    return jsonError("Unable to import guests.", 500);
  }
}

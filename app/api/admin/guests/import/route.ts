import { importGuests, importMode } from "@/lib/server/import-guests";
import { audit } from "@/lib/server/audit";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const body = await readJson(request);
    if (body.error) return body.error;
    const { weddingId = "primary", csv, mode } = (body.data ?? {}) as Record<string, unknown>;
    if (typeof weddingId !== "string" || !/^[A-Za-z0-9-]{1,80}$/.test(weddingId)) return jsonError("Select a valid wedding site.", 400);
    const result = await importGuests(request, weddingId, csv, Infinity, importMode(mode));
    if (result.status === 201) await audit({ action: "guests_import", outcome: "success", actor: `admin:${auth.admin._id}`, weddingId });
    return result;
  } catch (error) {
    console.error("Importing guests failed:", error);
    return jsonError("Unable to import guests.", 500);
  }
}

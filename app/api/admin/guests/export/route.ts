import { exportGuests } from "@/lib/server/export-guests";
import { audit } from "@/lib/server/audit";
import { jsonError, requireAdmin } from "@/lib/server/http";

export async function GET(request: Request) {
  const weddingId = new URL(request.url).searchParams.get("weddingId") ?? "primary";
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    if (!/^[A-Za-z0-9-]{1,80}$/.test(weddingId)) return jsonError("Invalid wedding ID.", 400);
    await audit({ action: "guests_export", outcome: "success", actor: `admin:${auth.admin._id}`, weddingId });
    return await exportGuests(weddingId);
  } catch (error) {
    console.error("Exporting guests failed:", error);
    return jsonError("Unable to export guests.", 500);
  }
}

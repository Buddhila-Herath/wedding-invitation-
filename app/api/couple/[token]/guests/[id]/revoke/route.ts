import { findCoupleWedding } from "@/lib/server/couple";
import { setCoupleGuestStatus } from "@/lib/server/couple-guest-status";
import { jsonError, verifySameOrigin } from "@/lib/server/http";

/** Switches the guest's invitation link off; it shows "not found" until switched on again. The wedding comes from the couple's session or private link, never from the request. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  const { token, id } = await params;
  return setCoupleGuestStatus(await findCoupleWedding(token), id, "revoked");
}

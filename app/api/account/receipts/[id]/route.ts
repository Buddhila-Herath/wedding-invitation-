import { requireCouple } from "@/lib/server/couple-auth";
import { jsonError } from "@/lib/server/http";
import { receiptResponse } from "@/lib/server/payments";

/** A couple can see only their own receipts. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireCouple();
    if (auth.error) return auth.error;
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/.test(id)) return jsonError("Receipt not found.", 404);
    return await receiptResponse(id, auth.couple._id) ?? jsonError("Receipt not found.", 404);
  } catch (error) {
    console.error("Loading a receipt failed:", error);
    return jsonError("Unable to load the receipt.", 500);
  }
}

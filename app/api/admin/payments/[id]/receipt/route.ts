import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin } from "@/lib/server/http";
import { receiptResponse } from "@/lib/server/payments";
import PaymentRequest from "@/models/PaymentRequest";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/.test(id)) return jsonError("Receipt not found.", 404);
    await connectToDatabase();
    const payment = await PaymentRequest.findById(id).select("receiptFileId").lean<{ receiptFileId: string }>();
    if (!payment) return jsonError("Receipt not found.", 404);
    return await receiptResponse(payment.receiptFileId) ?? jsonError("Receipt not found.", 404);
  } catch (error) {
    console.error("Loading a receipt failed:", error);
    return jsonError("Unable to load the receipt.", 500);
  }
}

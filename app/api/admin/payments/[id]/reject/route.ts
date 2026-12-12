import { NextResponse } from "next/server";
import { audit } from "@/lib/server/audit";
import { notifyCouple } from "@/lib/server/notify";
import { jsonError, readJson, requireAdmin, verifySameOrigin } from "@/lib/server/http";
import { rejectPayment, paymentView } from "@/lib/server/payments";
import { paymentRejectSchema } from "@/lib/validations/couple";
import { invalidMessage } from "@/lib/validations/plain-text";

/** Reject a payment that is still waiting. Deciding twice is refused. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const { id } = await params;
    if (!/^[0-9a-f-]{36}$/.test(id)) return jsonError("Payment not found.", 404);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = paymentRejectSchema.safeParse(body.data ?? {});
    if (!parsed.success) return jsonError(invalidMessage(parsed.error, parsed.error.issues[0]?.message ?? "Invalid note."), 400);
    const payment = await rejectPayment(id, String(auth.admin._id), parsed.data.note);
    if (!payment) return jsonError("This payment was already reviewed or does not exist.", 409);
    await notifyCouple(payment.coupleId as string, "payment.rejected", { template: String(payment.templateNameSnapshot), note: parsed.data.note });
    await audit({ action: "payment_reject", outcome: "success", actor: `admin:${auth.admin._id}`, weddingId: payment.weddingId, detail: `payment ${id}` });
    return NextResponse.json({ success: true, data: { payment: paymentView(payment) } });
  } catch (error) {
    console.error("Payment reject failed:", error);
    return jsonError("Unable to update the payment.", 500);
  }
}

import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin } from "@/lib/server/http";
import { paymentView } from "@/lib/server/payments";
import CoupleAccount from "@/models/CoupleAccount";
import PaymentRequest from "@/models/PaymentRequest";
import Receipt from "@/models/Receipt";
import { organizerName } from "@/lib/wedding/events";

const PAGE_SIZE = 20;

/** Payment requests, newest first, with the organizer's name and contact details. */
export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const params = new URL(request.url).searchParams;
    const status = params.get("status");
    const page = Math.max(1, Math.trunc(Number(params.get("page"))) || 1);
    const filter = status === "pending" || status === "approved" || status === "rejected" ? { status } : {};
    await connectToDatabase();
    const [payments, total, pendingCount] = await Promise.all([
      PaymentRequest.find(filter).sort({ submittedAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean<Record<string, unknown>[]>(),
      PaymentRequest.countDocuments(filter),
      PaymentRequest.countDocuments({ status: "pending" }),
    ]);
    const couples = await CoupleAccount.find({ _id: { $in: payments.map((item) => String(item.coupleId)) } })
      .select("groomName brideName organizerName email phone").lean<{ _id: string; groomName?: string; brideName?: string; organizerName?: string; email: string; phone?: string }[]>();
    const byId = new Map(couples.map((couple) => [couple._id, couple]));
    const receipts = await Receipt.find({ _id: { $in: payments.map((item) => String(item.receiptFileId)) } }).select("contentType").lean<{ _id: string; contentType: string }[]>();
    const receiptTypes = new Map(receipts.map((receipt) => [receipt._id, receipt.contentType]));
    return NextResponse.json({
      success: true,
      data: {
        payments: payments.map((item) => {
          const couple = byId.get(String(item.coupleId));
          return {
            ...paymentView(item),
            weddingId: String(item.weddingId),
            couple: couple ? { id: couple._id, groomName: couple.groomName ?? "", brideName: couple.brideName ?? "", name: organizerName(couple), email: couple.email, phone: couple.phone ?? "" } : null,
            receiptUrl: `/api/admin/payments/${String(item._id)}/receipt`,
            receiptType: receiptTypes.get(String(item.receiptFileId)) ?? "",
          };
        }),
        page,
        pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
        pendingCount,
      },
    });
  } catch (error) {
    console.error("Listing payments failed:", error);
    return jsonError("Unable to load payments.", 500);
  }
}

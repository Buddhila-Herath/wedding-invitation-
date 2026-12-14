import { NextResponse } from "next/server";
import { jsonError, requireAdmin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { accountSearch, PAGE_SIZE, pageCount, pageOf, searchPattern } from "@/lib/server/listing";
import { getPaymentSettings } from "@/lib/server/payments";
import { requestView } from "@/lib/server/requests";
import { organizerName } from "@/lib/wedding/events";
import { REQUEST_STATUSES } from "@/lib/wedding/requests";
import CoupleAccount from "@/models/CoupleAccount";
import CustomRequest from "@/models/CustomRequest";

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    const params = new URL(request.url).searchParams;
    const wanted = params.get("status");
    const page = pageOf(params);
    const search = searchPattern(params);
    const status = REQUEST_STATUSES.find((value) => value === wanted);
    await connectToDatabase();
    const matches = search ? await CoupleAccount.find(accountSearch(search)).select("_id").limit(500).lean<{ _id: string }[]>() : [];
    const filter = {
      ...(status && { status }),
      ...(search && { $or: [{ coupleId: { $in: matches.map((match) => match._id) } }, { eventName: search }] }),
    };
    const [records, total, pendingCount, settings] = await Promise.all([
      CustomRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean<(Record<string, unknown> & { coupleId: string })[]>(),
      CustomRequest.countDocuments(filter),
      CustomRequest.countDocuments({ status: "pending" }),
      getPaymentSettings(),
    ]);
    const accounts = await CoupleAccount.find({ _id: { $in: records.map((record) => record.coupleId) } })
      .select("groomName brideName organizerName email phone").lean<{ _id: string; groomName?: string; brideName?: string; organizerName?: string; email: string; phone?: string }[]>();
    const byId = new Map(accounts.map((account) => [String(account._id), account]));
    return NextResponse.json({
      success: true,
      data: {
        pendingCount,
        page,
        pageCount: pageCount(total),
        requests: records.map((record) => {
          const account = byId.get(record.coupleId);
          return { ...requestView(record, settings.currency, true), account: account ? { name: organizerName(account), email: account.email, phone: account.phone ?? "" } : undefined };
        }),
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Listing custom requests failed:", error);
    return jsonError("Unable to load the requests.", 500);
  }
}

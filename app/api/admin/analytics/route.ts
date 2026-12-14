import { cleanOldFiles } from "@/lib/server/cleanup";
import { after, NextResponse } from "next/server";
import { RANGES, summarise, type PaymentRow, type Range } from "@/lib/analytics";
import { connectToDatabase } from "@/lib/server/mongodb";
import { jsonError, requireAdmin } from "@/lib/server/http";
import { getPaymentSettings } from "@/lib/server/payments";
import { CATEGORY_LABELS, isEventCategory } from "@/lib/wedding/events";
import CoupleAccount from "@/models/CoupleAccount";
import CustomRequest from "@/models/CustomRequest";
import Guest from "@/models/Guest";
import PaymentRequest from "@/models/PaymentRequest";
import Wedding from "@/models/Wedding";

/** Counts and money for the business dashboard. Totals only: no names, emails or receipts. */
export async function GET(request: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;
    after(cleanOldFiles);
    const asked = new URL(request.url).searchParams.get("range") ?? "all";
    const range: Range = Object.hasOwn(RANGES, asked) ? asked as Range : "all";
    await connectToDatabase();
    const since = range === "all" ? {} : { createdAt: { $gte: new Date(Date.now() - Number(range) * 86_400_000) } };
    const countBy = (field: string) => [{ $group: { _id: `$${field}`, count: { $sum: 1 } } }];
    const [payments, settings, accounts, newAccounts, sites, requests, guests] = await Promise.all([
      PaymentRequest.find().select("status amount currency templateNameSnapshot categorySnapshot submittedAt reviewedAt").lean<Record<string, unknown>[]>(),
      getPaymentSettings(),
      CoupleAccount.countDocuments(),
      CoupleAccount.countDocuments(since),
      Wedding.aggregate<{ _id: string | null; count: number }>(countBy("accessStatus")),
      CustomRequest.aggregate<{ _id: string; count: number }>(countBy("status")),
      Guest.aggregate<{ _id: string | null; count: number }>(countBy("rsvpStatus")),
    ]);
    const rows: PaymentRow[] = payments.map((item) => ({
      status: item.status as PaymentRow["status"],
      amount: Number(item.amount) || 0,
      currency: String(item.currency),
      templateName: String(item.templateNameSnapshot),
      category: typeof item.categorySnapshot === "string" ? item.categorySnapshot : undefined,
      submittedAt: new Date(item.submittedAt as Date),
      reviewedAt: item.reviewedAt ? new Date(item.reviewedAt as Date) : undefined,
    }));
    const summary = summarise(rows, settings.currency, range, (value) => CATEGORY_LABELS[isEventCategory(value) ? value : "wedding"]);
    const counts = (list: { _id: string | null; count: number }[], fallback: string) => Object.fromEntries(list.map((item) => [item._id ?? fallback, item.count]));
    return NextResponse.json(
      { success: true, data: { ...summary, accounts, newAccounts, sites: counts(sites, "active"), requests: counts(requests, "pending"), guests: counts(guests, "pending") } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Working out the dashboard numbers failed:", error);
    return jsonError("Unable to load the dashboard.", 500);
  }
}

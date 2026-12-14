"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Bars, ChartCard, Columns, Donut, StatTile, STATUS, type Datum } from "@/components/charts/Charts";
import { useLiveEvents } from "@/components/realtime/useLiveEvents";
import { request } from "@/lib/api-client";
import { RANGES, type BusinessSummary, type Range } from "@/lib/analytics";
import { REQUEST_STATUSES, STATUS_LABELS } from "@/lib/wedding/requests";

type Data = BusinessSummary & { accounts: number; newAccounts: number; sites: Record<string, number>; requests: Record<string, number>; guests: Record<string, number> };

export default function BusinessDashboard() {
  const [range, setRange] = useState<Range>("all");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    request<Data>(`/api/admin/analytics?range=${range}`, { signal: controller.signal })
      .then((next) => { setData(next); setError(""); })
      .catch((loadError: unknown) => {
        if (!(loadError instanceof Error && loadError.name === "AbortError")) setError(loadError instanceof Error ? loadError.message : "Unable to load the dashboard.");
      });
    return () => controller.abort();
  }, [range, version]);

  // New payments and replies change the numbers without a page refresh.
  useLiveEvents({ as: "admin", onEvent: reload, poll: reload });

  const money = (amount: number) => `${data?.currency ?? ""} ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  const sold = (count: number) => `${count} sold`;

  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F] sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link className="inline-flex items-center gap-2 text-sm text-[#70695D]" href="/admin"><ArrowLeft size={15} />Invitation sites</Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-serif text-3xl">Business dashboard</h1>
          <label className="text-sm">Period
            <select className="ml-2 rounded-lg border border-[#E6E0D4] bg-white px-3 py-2" onChange={(event) => setRange(event.target.value as Range)} value={range}>
              {Object.entries(RANGES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>

        {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
        {!data ? !error && <p className="mt-8 text-sm text-[#81796C]">Loading...</p> : <Report data={data} money={money} sold={sold} />}
      </div>
    </main>
  );
}

function Report({ data, money, sold }: { data: Data; money: (amount: number) => string; sold: (count: number) => string }) {
  const outcomes: Datum[] = [
    { label: "Approved", value: data.sales, color: STATUS.good },
    { label: "Waiting", value: data.pending.count, color: STATUS.warning },
    { label: "Rejected", value: data.rejected.count, color: STATUS.critical },
  ];
  const months: Datum[] = data.months.map((month) => ({ label: month.label, value: month.amount, note: sold(month.count) }));
  const templates: Datum[] = data.templates.slice(0, 8).map((item) => ({ label: item.label, value: item.amount, note: sold(item.count) }));
  const categories: Datum[] = data.categories.map((item) => ({ label: item.label, value: item.amount, note: sold(item.count) }));
  const guests: Datum[] = [
    { label: "Attending", value: data.guests.accepted ?? 0, color: STATUS.good },
    { label: "No reply yet", value: data.guests.pending ?? 0, color: STATUS.warning },
    { label: "Not attending", value: data.guests.declined ?? 0, color: STATUS.critical },
  ];
  const sites: Datum[] = [["active", "Live"], ["draft", "Not paid yet"], ["payment_pending", "Payment waiting"], ["suspended", "Suspended"]].map(([key, label]) => ({ label, value: data.sites[key] ?? 0 }));
  const requests: Datum[] = REQUEST_STATUSES.map((status) => ({ label: STATUS_LABELS[status], value: data.requests[status] ?? 0 }));

  return (
    <>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Money received" note="Approved payments" value={money(data.revenue)} />
        <StatTile label="Templates sold" note={`Average sale ${money(data.averageSale)}`} value={String(data.sales)} />
        <StatTile label="Waiting for your review" note={money(data.pending.amount)} value={String(data.pending.count)} />
        <StatTile label="Rejected payments" note={money(data.rejected.amount)} value={String(data.rejected.count)} />
        <StatTile label="Approval rate" note="Approved out of all reviewed" value={data.approvalRate === null ? "–" : `${data.approvalRate}%`} />
        <StatTile label="Accounts" note={`${data.newAccounts} new in this period`} value={String(data.accounts)} />
        <StatTile label="Live sites" value={String(data.sites.active ?? 0)} />
        <StatTile label="Guests invited" note={`${data.guests.accepted ?? 0} attending`} value={String(guests.reduce((sum, item) => sum + item.value, 0))} />
      </div>
      {data.otherCurrency > 0 && <p className="mt-3 text-xs text-[#81796C]">{data.otherCurrency} payment(s) in another currency are not in these totals.</p>}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ChartCard className="lg:col-span-2" data={months} format={money} title="Money received each month (last 12 months)"><Columns data={months} format={money} /></ChartCard>
        <ChartCard data={outcomes} title="Payment decisions"><Donut data={outcomes} totalLabel="payments" /></ChartCard>
        <ChartCard className="lg:col-span-2" data={templates} format={money} title="Best-selling templates"><Bars data={templates} format={money} /></ChartCard>
        <ChartCard data={categories} format={money} title="Sales by category"><Bars data={categories} format={money} /></ChartCard>
        <ChartCard data={sites} title="Sites by status"><Bars data={sites} /></ChartCard>
        <ChartCard data={guests} title="Guest replies, all sites"><Donut data={guests} totalLabel="guests" /></ChartCard>
        <ChartCard data={requests} title="Custom requests"><Bars data={requests} /></ChartCard>
      </div>
      <p className="mt-3 text-xs text-[#81796C]">Money, sales, decisions and new accounts follow the chosen period. Sites, guests, requests and payments waiting show how things stand now.</p>
    </>
  );
}

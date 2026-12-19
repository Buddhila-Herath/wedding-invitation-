"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DateRange, listQuery, Pager, type Range } from "@/components/admin/ListTools";
import { useToast } from "@/components/ui/Toast";
import { request } from "@/lib/api-client";
import { AUDIT_GROUPS } from "@/lib/audit-groups";

type Event = { id: string; at: string; actor: string; action: string; outcome: string; ip?: string; detail?: string };
type Result = { events: Event[]; pageCount: number; total: number };

const select = "mt-1 block rounded-lg border border-[#E6E0D4] bg-white px-3 py-1.5 text-sm";
const OUTCOME = { success: "bg-emerald-100 text-emerald-900", failure: "bg-red-100 text-red-800", blocked: "bg-amber-100 text-amber-900" } as Record<string, string>;

export default function LogsViewer() {
  const toast = useToast();
  const [group, setGroup] = useState("all");
  const [outcome, setOutcome] = useState("all");
  const [range, setRange] = useState<Range>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    let cancelled = false;
    request<Result>(`/api/admin/security/activity${listQuery({ group, outcome, ...range, page })}`)
      .then((data) => { if (!cancelled) setResult(data); })
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Unable to load the logs."));
    return () => { cancelled = true; };
  }, [group, outcome, range, page, toast]);

  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F] sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link className="inline-flex items-center gap-2 text-sm text-[#70695D]" href="/admin/weddings"><ArrowLeft size={15} />Invitation sites</Link>
        <h1 className="mt-3 font-serif text-3xl">Activity logs</h1>
        <p className="mt-1 text-sm text-[#70695D]">Who did what, newest first. Records are kept for 180 days.</p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">Type
            <select className={select} onChange={(event) => { setGroup(event.target.value); setPage(1); }} value={group}>
              <option value="all">Everything</option>
              {Object.entries(AUDIT_GROUPS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="text-sm">Result
            <select className={select} onChange={(event) => { setOutcome(event.target.value); setPage(1); }} value={outcome}>
              <option value="all">Any</option><option value="success">Success</option><option value="failure">Failure</option><option value="blocked">Blocked</option>
            </select>
          </label>
          <DateRange onChange={(value) => { setRange(value); setPage(1); }} value={range} />
        </div>
        {!result ? <p className="mt-6 text-sm text-[#6F675B]">Loading...</p> : !result.events.length ? <p className="mt-6 text-sm text-[#6F675B]">No records match.</p> : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E8E1D4] bg-white">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="bg-[#FBF8F1] text-xs uppercase text-[#6F675B]"><tr><th className="p-3">When</th><th className="p-3">Action</th><th className="p-3">Result</th><th className="p-3">Who</th><th className="p-3">Details</th></tr></thead>
              <tbody>
                {result.events.map((event) => (
                  <tr className="border-t border-[#F0EBE1] align-top" key={event.id}>
                    <td className="whitespace-nowrap p-3 text-xs">{new Date(event.at).toLocaleString()}</td>
                    <td className="p-3">{event.action.replaceAll("_", " ")}</td>
                    <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs ${OUTCOME[event.outcome] ?? ""}`}>{event.outcome}</span></td>
                    <td className="break-all p-3 text-xs">{event.actor}{event.ip && <span className="block text-[#6F675B]">{event.ip}</span>}</td>
                    <td className="break-words p-3 text-xs">{event.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {result && <Pager onPage={setPage} page={page} pageCount={result.pageCount} total={result.total} />}
      </div>
    </main>
  );
}

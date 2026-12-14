"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, FileText, X } from "lucide-react";
import { eventTypeName } from "@/lib/wedding/events";
import { request } from "@/lib/api-client";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { DateRange, listQuery, Pager, SearchBox, type Range } from "@/components/admin/ListTools";
import SoundToggle from "@/components/realtime/SoundToggle";
import EnableNotifications from "@/components/pwa/EnableNotifications";
import InstallApp from "@/components/pwa/InstallApp";
import { useLiveEvents, type LiveEvent } from "@/components/realtime/useLiveEvents";
import { paymentAlert } from "@/lib/realtime/messages";

type Payment = {
  id: string; status: "pending" | "approved" | "rejected"; templateName: string; categoryName: string; eventTypeName: string; amount: number; currency: string;
  adminNote: string; submittedAt: string; reviewedAt?: string; receiptUrl: string; receiptType: string; weddingId: string;
  couple: { id: string; groomName: string; brideName: string; name: string; email: string; phone: string } | null;
};
type Couple = { id: string; groomName: string; brideName: string; name: string; email: string; phone: string; status: "active" | "blocked"; wedding: { slug?: string; templateId?: string; eventType?: string; accessStatus: string } | null };
type Bank = { accountName: string; bankName: string; accountNumber: string; branch: string; instructions: string; currency: string };

const field = "mt-1 w-full rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm";
const STATUS_STYLE = { pending: "bg-amber-100 text-amber-900", approved: "bg-emerald-100 text-emerald-900", rejected: "bg-red-100 text-red-800" };

export default function PaymentsManager() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<"payments" | "couples" | "bank">("payments");
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState({ pageCount: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [range, setRange] = useState<Range>({ from: "", to: "" });
  const [couplePage, setCouplePage] = useState(1);
  const [couplePages, setCouplePages] = useState(1);
  const [coupleSearch, setCoupleSearch] = useState("");
  const searchPayments = useCallback((text: string) => { setSearch(text); setPage(1); }, []);
  const searchCouples = useCallback((text: string) => { setCoupleSearch(text); setCouplePage(1); }, []);
  const [open, setOpen] = useState<Payment | null>(null);
  const [note, setNote] = useState("");
  const [couples, setCouples] = useState<Couple[] | null>(null);
  const [bank, setBank] = useState<Bank | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPayments = useCallback(() => {
    request<{ payments: Payment[]; pendingCount: number; pageCount: number; total: number }>(`/api/admin/payments${listQuery({ status: filter, q: search, ...range, page })}`)
      .then((data) => {
        setPayments(data.payments); setPendingCount(data.pendingCount); setPages(data);
        // Approving the last one on a page leaves it empty.
        if (page > data.pageCount) setPage(data.pageCount);
      })
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Unable to load payments."));
  }, [filter, search, range, page, toast]);
  const loadCouples = useCallback(() => {
    request<{ couples: Couple[]; pageCount: number }>(`/api/admin/couples${listQuery({ q: coupleSearch, page: couplePage })}`).then((data) => { setCouples(data.couples); setCouplePages(data.pageCount); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Unable to load couples."));
  }, [coupleSearch, couplePage, toast]);

  useEffect(loadPayments, [loadPayments]);

  // "View Payment" in a notification links here with ?open=<payment id>: open that payment's review.
  const router = useRouter();
  const wanted = useSearchParams().get("open");
  useEffect(() => {
    if (!wanted || !payments) return;
    const found = payments.find((payment) => payment.id === wanted);
    queueMicrotask(() => {
      if (found) { setOpen(found); setNote(""); }
      router.replace("/admin/payments", { scroll: false });
    });
  }, [wanted, payments, router]);
  const live = useLiveEvents({
    as: "admin",
    // AdminAlerts shows the pop-up and plays the sound; this page only refreshes its list.
    onEvent: (message: LiveEvent) => { if (paymentAlert(message)) loadPayments(); },
    poll: loadPayments,
  });
  useEffect(() => { if (tab === "couples") loadCouples(); }, [tab, loadCouples]);
  useEffect(() => {
    if (tab === "bank" && !bank) request<{ settings: Bank }>("/api/admin/payment-settings").then((data) => setBank(data.settings)).catch(() => toast.error("Unable to load bank details."));
  }, [tab, bank, toast]);

  async function decide(kind: "approve" | "reject") {
    if (!open) return;
    if (kind === "reject" && note.trim().length < 3) return toast.error("Write why the payment is rejected, so the organizer can fix it.");
    if (kind === "approve" && !await confirm({ title: "Approve this payment?", message: `${open.couple?.name || "This organizer"} will get full access to the ${open.templateName} template (${open.eventTypeName}).`, confirmLabel: "Approve" })) return;
    setBusy(true);
    try {
      await request(`/api/admin/payments/${open.id}/${kind}`, { method: "POST", body: JSON.stringify({ note: note.trim() }) });
      toast.success(kind === "approve" ? "Payment approved. The template is unlocked." : "Payment rejected. The organizer can upload a new receipt.");
      setOpen(null);
      setNote("");
      loadPayments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update the payment.");
    } finally {
      setBusy(false);
    }
  }

  async function saveBank(event: FormEvent) {
    event.preventDefault();
    if (!bank) return;
    setBusy(true);
    try {
      const data = await request<{ settings: Bank }>("/api/admin/payment-settings", { method: "PUT", body: JSON.stringify(bank) });
      setBank(data.settings);
      toast.success("Bank details saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save bank details.");
    } finally {
      setBusy(false);
    }
  }

  async function setCoupleStatus(couple: Couple, status: Couple["status"]) {
    if (status === "blocked" && !await confirm({ title: "Block this account?", message: `${couple.email} will be signed out and cannot sign in until unblocked.`, confirmLabel: "Block", tone: "danger" })) return;
    try {
      await request(`/api/admin/couples/${couple.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast.success(status === "blocked" ? "Account blocked." : "Account unblocked.");
      loadCouples();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update the account.");
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F] sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link className="inline-flex items-center gap-2 text-sm text-[#70695D]" href="/admin/weddings"><ArrowLeft size={15} />Invitation sites</Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-serif text-3xl">Payments and organizers</h1>
          <div className="flex flex-wrap items-center gap-2"><SoundToggle status={live} /><EnableNotifications as="admin" /><InstallApp /></div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2" role="tablist">
          {([["payments", `Payments${pendingCount ? ` (${pendingCount} waiting)` : ""}`], ["couples", "Organizer accounts"], ["bank", "Bank details"]] as const).map(([key, label]) => (
            <button aria-selected={tab === key} className={`rounded-full border px-4 py-2 text-sm ${tab === key ? "border-[#302B22] bg-[#302B22] text-white" : "border-[#E6E0D4] bg-white"}`} key={key} onClick={() => setTab(key)} role="tab" type="button">{label}</button>
          ))}
        </div>

        {tab === "payments" && (
          <section className="mt-6">
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm">Show
                <select className="mt-1 block rounded-lg border border-[#E6E0D4] bg-white px-3 py-1.5" onChange={(event) => { setFilter(event.target.value as typeof filter); setPage(1); }} value={filter}>
                  <option value="pending">Waiting for review</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All</option>
                </select>
              </label>
              <SearchBox label="Name, email or template" onSearch={searchPayments} />
              <DateRange onChange={(value) => { setRange(value); setPage(1); }} value={range} />
            </div>
            {!payments ? <p className="mt-6 text-sm text-[#81796C]">Loading...</p> : payments.length === 0 ? <p className="mt-6 text-sm text-[#81796C]">No payments here.</p> : (
              <ul className="mt-4 grid gap-3 md:grid-cols-2">
                {payments.map((payment) => (
                  <li className="rounded-2xl border border-[#E8E1D4] bg-white p-4" key={payment.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{payment.couple?.name || "Deleted account"}</p>
                        <p className="text-xs text-[#81796C]">{payment.couple?.email}{payment.couple?.phone ? ` · ${payment.couple.phone}` : ""}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs capitalize ${STATUS_STYLE[payment.status]}`}>{payment.status}</span>
                    </div>
                    <p className="mt-2 text-sm">{payment.templateName} · <strong>{payment.currency} {payment.amount.toLocaleString()}</strong></p>
                    <p className="text-xs text-[#81796C]">{payment.categoryName} · {payment.eventTypeName}</p>
                    <p className="text-xs text-[#81796C]">Sent {new Date(payment.submittedAt).toLocaleString()}</p>
                    {payment.adminNote && <p className="mt-1 text-xs text-[#5E574B]">Note: {payment.adminNote}</p>}
                    <button className="mt-3 rounded-full bg-[#302B22] px-4 py-1.5 text-sm text-white" onClick={() => { setOpen(payment); setNote(""); }} type="button">View payment</button>
                  </li>
                ))}
              </ul>
            )}
            {payments && <Pager onPage={setPage} page={page} pageCount={pages.pageCount} total={pages.total} />}
          </section>
        )}

        {tab === "couples" && (
          <div className="mt-6">
          <SearchBox label="Name or email" onSearch={searchCouples} />
          <section className="mt-3 overflow-x-auto rounded-2xl border border-[#E8E1D4] bg-white">
            {!couples ? <p className="p-4 text-sm">Loading...</p> : couples.length === 0 ? <p className="p-4 text-sm text-[#81796C]">No organizer accounts yet.</p> : (
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="bg-[#FBF8F1] text-xs uppercase text-[#81796C]"><tr><th className="p-3">Organizer</th><th className="p-3">Contact</th><th className="p-3">Site</th><th className="p-3">Account</th></tr></thead>
                <tbody>
                  {couples.map((couple) => (
                    <tr className="border-t border-[#F0EBE1]" key={couple.id}>
                      <td className="p-3">{couple.name}</td>
                      <td className="p-3">{couple.email}<br /><span className="text-xs text-[#81796C]">{couple.phone}</span></td>
                      <td className="p-3">{couple.wedding ? <>{couple.wedding.templateId} <span className="text-xs text-[#81796C]">({eventTypeName(couple.wedding)}, {couple.wedding.accessStatus.replace("_", " ")})</span></> : <span className="text-[#81796C]">Not started</span>}</td>
                      <td className="p-3">
                        <button className="rounded-full border border-[#E6E0D4] px-3 py-1 text-xs" onClick={() => void setCoupleStatus(couple, couple.status === "active" ? "blocked" : "active")} type="button">{couple.status === "active" ? "Block" : "Unblock"}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <Pager onPage={setCouplePage} page={couplePage} pageCount={couplePages} />
          </div>
        )}

        {tab === "bank" && (
          <form className="mt-6 max-w-xl space-y-3 rounded-2xl border border-[#E8E1D4] bg-white p-5" onSubmit={saveBank}>
            {!bank ? <p className="text-sm">Loading...</p> : (
              <>
                <p className="text-sm text-[#70695D]">Couples see these details on their payment page.</p>
                {([["accountName", "Account name"], ["bankName", "Bank name"], ["accountNumber", "Account number"], ["branch", "Branch (optional)"], ["currency", "Currency (3 letters)"]] as const).map(([key, label]) => (
                  <label className="block text-sm" key={key}>{label}<input className={field} onChange={(event) => setBank({ ...bank, [key]: event.target.value })} value={bank[key]} /></label>
                ))}
                <label className="block text-sm">Payment reference instructions<textarea className={field} maxLength={1000} onChange={(event) => setBank({ ...bank, instructions: event.target.value })} rows={4} value={bank.instructions} /></label>
                <button className="rounded-full bg-[#302B22] px-5 py-2 text-sm text-white disabled:opacity-60" disabled={busy} type="submit">Save bank details</button>
              </>
            )}
          </form>
        )}
      </div>

      {open && (
        <div aria-labelledby="payment-title" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" role="dialog">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-serif text-2xl" id="payment-title">{open.couple?.name || "Payment"}</h2>
              <button aria-label="Close" className="rounded-full border border-[#E6E0D4] p-2" onClick={() => setOpen(null)} type="button"><X size={16} /></button>
            </div>
            <div className="mt-4 grid gap-5 md:grid-cols-[1fr_18rem]">
              <div className="flex min-h-[18rem] items-center justify-center overflow-hidden rounded-xl border border-[#E8E1D4] bg-[#FBF8F1]">
                {open.receiptType.startsWith("image/")
                  // eslint-disable-next-line @next/next/no-img-element -- a private, signed-in-only file; not for the image optimiser
                  ? <img alt="Payment receipt" className="max-h-[70vh] w-full object-contain" src={open.receiptUrl} />
                  : <a className="inline-flex items-center gap-2 rounded-full bg-[#302B22] px-5 py-2.5 text-sm text-white" href={open.receiptUrl} rel="noreferrer" target="_blank"><FileText size={16} />Open PDF receipt</a>}
              </div>
              <div className="space-y-2 text-sm">
                <p><span className="text-[#81796C]">Email:</span> {open.couple?.email}</p>
                {open.couple?.phone && <p><span className="text-[#81796C]">Phone:</span> {open.couple.phone}</p>}
                <p><span className="text-[#81796C]">Template:</span> {open.templateName}</p>
                <p><span className="text-[#81796C]">Category:</span> {open.categoryName}</p>
                <p><span className="text-[#81796C]">Event type:</span> {open.eventTypeName}</p>
                <p><span className="text-[#81796C]">Expected:</span> <strong>{open.currency} {open.amount.toLocaleString()}</strong></p>
                <p><span className="text-[#81796C]">Sent:</span> {new Date(open.submittedAt).toLocaleString()}</p>
                <p><span className="text-[#81796C]">Status:</span> <span className="capitalize">{open.status}</span></p>
                <a className="inline-flex items-center gap-1 text-[#8A6B25] underline" href={open.receiptUrl} rel="noreferrer" target="_blank"><FileText size={14} />Open receipt in a new tab</a>
                {open.status === "pending" ? (
                  <>
                    <label className="mt-3 block">Note (required to reject)<textarea className={field} maxLength={500} onChange={(event) => setNote(event.target.value)} rows={3} value={note} /></label>
                    <div className="flex gap-2 pt-1">
                      <button className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-4 py-2 text-white disabled:opacity-60" disabled={busy} onClick={() => void decide("approve")} type="button"><Check size={15} />Approve Payment</button>
                      <button className="inline-flex items-center gap-1 rounded-full bg-red-700 px-4 py-2 text-white disabled:opacity-60" disabled={busy} onClick={() => void decide("reject")} type="button"><X size={15} />Reject Payment</button>
                    </div>
                  </>
                ) : open.adminNote && <p><span className="text-[#81796C]">Note:</span> {open.adminNote}</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

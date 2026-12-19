"use client";

import DeleteAccount from "@/components/account/DeleteAccount";
import { MAX_RECEIPT_UPLOAD_BYTES, shrinkReceipt } from "@/components/account/shrink-receipt";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, ExternalLink, LogOut, Upload, XCircle } from "lucide-react";
import { CoupleRequestError, coupleRequest } from "@/lib/couple-client";
import { request } from "@/lib/api-client";
import { useToast } from "@/components/ui/Toast";
import MyRequests from "@/components/account/MyRequests";
import EnableNotifications from "@/components/pwa/EnableNotifications";
import InstallApp from "@/components/pwa/InstallApp";
import { useLiveEvents, type LiveEvent } from "@/components/realtime/useLiveEvents";
import { coupleAlert } from "@/lib/realtime/messages";
import type { WeddingTemplateDefinition } from "@/lib/types";
import { CATEGORY_LABELS, GALLERY_CATEGORIES, eventTypeName, isWedding, type EventCategory } from "@/lib/wedding/events";

export type AccountData = {
  couple: { id: string; groomName: string; brideName: string; organizerName: string; displayName: string; email: string; phone: string };
  wedding: { id: string; slug?: string; templateId?: string; eventType?: string; accessStatus: "draft" | "payment_pending" | "active" | "suspended" } | null;
  template: { id: string; name: string; price: number; category: string; eventType: string; eventLabel?: string } | null;
  payment: { id: string; status: "pending" | "approved" | "rejected"; templateName: string; amount: number; currency: string; adminNote: string; submittedAt: string } | null;
  bank: { accountName: string; bankName: string; accountNumber: string; branch: string; instructions: string; currency: string };
};

export const money = (amount: number, currency: string) => `${currency} ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#E8E1D4] bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-serif text-xl">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** The couple's own area. Shows the next step: choose a template, pay, wait for approval, then manage the site. */
export default function CoupleDashboard({ children }: { children?: (account: AccountData, liveVersion: number) => ReactNode }) {
  const router = useRouter();
  const toast = useToast();
  const [account, setAccount] = useState<AccountData | null>(null);
  const [templates, setTemplates] = useState<WeddingTemplateDefinition[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** Set when a wedding template needs the groom's and bride's names first: the template to retry. */
  const [needsNames, setNeedsNames] = useState("");
  const file = useRef<HTMLInputElement>(null);

  /** Only the newest request may update the page: a slow older reply must not put "pending" back over "approved". */
  const latestLoad = useRef(0);
  const load = useCallback(() => {
    const sequence = ++latestLoad.current;
    coupleRequest<AccountData>("/api/account")
      .then((data) => { if (sequence === latestLoad.current) setAccount(data); })
      .catch((loadError: unknown) => { if (sequence === latestLoad.current) setError(loadError instanceof Error ? loadError.message : "Unable to load your account."); });
  }, []);

  /** Goes up when guests reply or leave a wish, so the guest list, counts, messages and wishes reload without a page refresh. */
  const [liveVersion, setLiveVersion] = useState(0);
  const pendingRefresh = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshGuests = useCallback(() => {
    // Several replies arriving together cause one reload, not one each.
    if (pendingRefresh.current) return;
    pendingRefresh.current = setTimeout(() => {
      pendingRefresh.current = null;
      setLiveVersion((current) => current + 1);
    }, 400);
  }, []);
  useEffect(() => () => { if (pendingRefresh.current) clearTimeout(pendingRefresh.current); }, []);

  const [requestVersion, setRequestVersion] = useState(0);

  useLiveEvents({
    as: "couple",
    onEvent: (message: LiveEvent) => {
      if (message.event === "rsvp.received" || message.event === "wish.received") refreshGuests();
      if (message.event === "request.updated") setRequestVersion((current) => current + 1);
      const alert = coupleAlert(message);
      if (!alert) return;
      toast[alert.tone](alert.text);
      load();
    },
    poll: () => { load(); setRequestVersion((current) => current + 1); },
  });

  useEffect(() => {
    load();
    request<{ templates: WeddingTemplateDefinition[] }>("/api/templates").then((data) => setTemplates(data.templates)).catch(() => undefined);
  }, [load]);

  const choose = useCallback(async (templateId: string) => {
    setBusy(true);
    try {
      await coupleRequest("/api/account/wedding", { method: "POST", body: JSON.stringify({ templateId }) });
      try { sessionStorage.removeItem("chosenTemplate"); } catch { /* storage may be blocked */ }
      setNeedsNames("");
      toast.success("Template selected.");
      load();
    } catch (chooseError) {
      if (chooseError instanceof CoupleRequestError && chooseError.code === "profile_incomplete") {
        setNeedsNames(templateId);
        return;
      }
      toast.error(chooseError instanceof Error ? chooseError.message : "Unable to choose the template.");
    } finally {
      setBusy(false);
    }
  }, [load, toast]);

  // A template picked on the public gallery before signing in is applied once.
  const autoChosen = useRef(false);
  useEffect(() => {
    if (!account || autoChosen.current) return;
    let stored: string | null = null;
    try { stored = sessionStorage.getItem("chosenTemplate"); } catch { stored = null; }
    const wanted = new URLSearchParams(window.location.search).get("template") ?? stored;
    autoChosen.current = true;
    const status = account.wedding?.accessStatus;
    if (wanted && wanted !== account.wedding?.templateId && (!status || status === "draft") && account.payment?.status !== "pending") queueMicrotask(() => void choose(wanted));
  }, [account, choose]);

  async function upload(selected: File | undefined) {
    if (!selected) return;
    setBusy(true);
    try {
      const body = await shrinkReceipt(selected);
      if (body.size > MAX_RECEIPT_UPLOAD_BYTES) throw new Error("Choose a receipt smaller than 4 MB.");
      await coupleRequest("/api/account/payments", { method: "POST", body, headers: { "Content-Type": body.type || "application/octet-stream" } });
      toast.success("Receipt sent. We will let you know when it is checked.");
      load();
    } catch (uploadError) {
      toast.error(uploadError instanceof Error ? uploadError.message : "Unable to upload the receipt.");
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  async function signOut() {
    await fetch("/api/couple-auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/couple/login");
    router.refresh();
  }

  if (error) return <main className="p-10 text-center text-sm text-red-700" role="alert">{error}</main>;
  if (!account) return <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] text-sm text-[#70695D]">Loading your account...</main>;

  const status = account.wedding?.accessStatus;
  const canChoose = !account.wedding || (status === "draft" && account.payment?.status !== "pending");
  const needsPayment = status === "draft" && account.template && account.payment?.status !== "pending";
  const wedding = !account.wedding || isWedding(account.wedding);
  const groups = GALLERY_CATEGORIES.concat("other")
    .map((category) => ({ category, items: templates.filter((template) => (template.category ?? "wedding") === category) }))
    .filter((group) => group.items.length > 0);

  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F] sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#80651F]">{wedding ? "Your wedding" : "Your event"}</p>
            <h1 className="font-serif text-3xl">{account.couple.displayName}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {account.wedding?.slug && status === "active" && <Link className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] bg-white px-4 py-2 text-sm" href={`/weddings/${account.wedding.slug}`} target="_blank"><ExternalLink size={15} />My Invitation Site</Link>}
            <button className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] bg-white px-4 py-2 text-sm" onClick={signOut} type="button"><LogOut size={15} />Sign out</button>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-2"><EnableNotifications as="couple" /><InstallApp /></div>
        <StatusBanner account={account} />

        {needsNames && <CompleteNames account={account} onCancel={() => setNeedsNames("")} onSaved={() => { load(); void choose(needsNames); }} />}

        {needsPayment && account.template && (
          <Card title="Pay for your template">
            <div className="grid gap-6 md:grid-cols-2">
              <dl className="space-y-2 text-sm">
                <Row label="Template" value={account.template.name} />
                <Row label="Category" value={CATEGORY_LABELS[account.template.category as EventCategory] ?? "Wedding"} />
                <Row label="Event type" value={eventTypeName(account.template)} />
                <Row label="Amount" value={money(account.template.price, account.bank.currency)} strong />
                <Row label="Account name" value={account.bank.accountName || "Not set yet"} />
                <Row label="Bank" value={account.bank.bankName || "Not set yet"} />
                <Row label="Account number" value={account.bank.accountNumber || "Not set yet"} />
                {account.bank.branch && <Row label="Branch" value={account.bank.branch} />}
                <Row label="Reference" value={account.couple.displayName} />
              </dl>
              <div>
                {account.bank.instructions && <p className="whitespace-pre-line rounded-xl bg-[#FBF8F1] p-4 text-sm text-[#5E574B]">{account.bank.instructions}</p>}
                <p className="mt-4 text-sm text-[#70695D]">After the bank transfer, upload a photo or PDF of the slip (JPG, PNG, WebP or PDF; large photos are made smaller for you, PDFs up to 4 MB).</p>
                <input accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" id="receipt" onChange={(event) => void upload(event.target.files?.[0])} ref={file} type="file" />
                <label className={`mt-3 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#302B22] px-5 py-2.5 text-sm text-white ${busy ? "pointer-events-none opacity-60" : ""}`} htmlFor="receipt"><Upload size={15} />{busy ? "Uploading..." : "Upload payment receipt"}</label>
              </div>
            </div>
          </Card>
        )}

        {status === "active" && children?.(account, liveVersion)}

        <MyRequests version={requestVersion} />

        {canChoose && (
          <Card title={account.wedding ? "Change your template" : "Choose your template"}>
            {templates.length === 0 ? <p className="text-sm text-[#6F675B]">Loading templates...</p> : groups.map((group) => (
              <div className="mt-4 first:mt-0" key={group.category}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#80651F]">{CATEGORY_LABELS[group.category]}</h3>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((template) => {
                    const current = template.id === account.wedding?.templateId;
                    return (
                      <li className={`rounded-xl border p-4 ${current ? "border-[#A88739] bg-[#FBF8F1]" : "border-[#E8E1D4]"}`} key={template.id}>
                        <p className="font-medium">{template.name}</p>
                        <p className="text-xs text-[#6F675B]">{[eventTypeName(template), template.styleTag].filter(Boolean).join(" · ")}</p>
                        <p className="mt-2 text-sm font-semibold">{template.price ? money(template.price, account.bank.currency) : "Free"}</p>
                        <div className="mt-3 flex gap-2">
                          <Link className="rounded-full border border-[#E6E0D4] px-3 py-1.5 text-xs" href={`/templates/${template.id}`} target="_blank">Preview</Link>
                          <button className="rounded-full bg-[#302B22] px-3 py-1.5 text-xs text-white disabled:opacity-50" disabled={busy || current} onClick={() => void choose(template.id)} type="button">{current ? "Selected" : "Select"}</button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </Card>
        )}

        <DeleteAccount />
      </div>
    </main>
  );
}

/** Shown when a wedding template is chosen by an account without the couple's names. */
function CompleteNames({ account, onCancel, onSaved }: { account: AccountData; onCancel: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [names, setNames] = useState({ groomName: account.couple.groomName, brideName: account.couple.brideName });
  const [saving, setSaving] = useState(false);
  const field = "mt-1 w-full rounded-xl border border-[#E6E0D4] bg-[#FDFCF9] px-4 py-2.5 outline-none focus:border-[#A88739]";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await coupleRequest("/api/account", { method: "PATCH", body: JSON.stringify({ groomName: names.groomName.trim(), brideName: names.brideName.trim() }) });
      onSaved();
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "Unable to save the names.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Complete your wedding details">
      <p className="text-sm text-[#70695D]">A wedding template shows the couple&apos;s names. Add them to continue.</p>
      <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={save}>
        <label className="block text-sm font-medium">Groom name<input className={field} maxLength={100} name="groomName" onChange={(event) => setNames((value) => ({ ...value, groomName: event.target.value }))} required value={names.groomName} /></label>
        <label className="block text-sm font-medium">Bride name<input className={field} maxLength={100} name="brideName" onChange={(event) => setNames((value) => ({ ...value, brideName: event.target.value }))} required value={names.brideName} /></label>
        <div className="flex gap-2 sm:col-span-2">
          <button className="rounded-full bg-[#302B22] px-5 py-2.5 text-sm text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? "Saving..." : "Save and continue"}</button>
          <button className="rounded-full border border-[#E6E0D4] px-5 py-2.5 text-sm" onClick={onCancel} type="button">Cancel</button>
        </div>
      </form>
    </Card>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className="flex justify-between gap-4 border-b border-[#F0EBE1] pb-2"><dt className="text-[#6F675B]">{label}</dt><dd className={`text-right ${strong ? "text-base font-semibold" : ""}`}>{value}</dd></div>;
}

function StatusBanner({ account }: { account: AccountData }) {
  const { wedding, payment } = account;
  if (!wedding) return <Banner icon={<Clock size={18} />} tone="info" text="Choose a template below to start your invitation website." />;
  if (wedding.accessStatus === "suspended") return <Banner icon={<XCircle size={18} />} tone="error" text="Your site is suspended. Please contact us." />;
  if (wedding.accessStatus === "active") return <Banner icon={<CheckCircle2 size={18} />} tone="success" text={`Your ${account.template?.name ?? ""} template is unlocked. You can now edit your site and add guests.`} />;
  if (payment?.status === "pending") return <Banner icon={<Clock size={18} />} tone="info" text={`Pending verification: we received your receipt for ${payment.templateName} and will check it soon.`} />;
  if (payment?.status === "rejected") return <Banner icon={<XCircle size={18} />} tone="error" text={`Your last receipt was not accepted${payment.adminNote ? `: ${payment.adminNote}` : "."} Please upload a corrected receipt.`} />;
  return <Banner icon={<Clock size={18} />} tone="info" text="Pay for your template and upload the receipt to unlock editing, guests and invitations." />;
}

function Banner({ icon, text, tone }: { icon: ReactNode; text: string; tone: "info" | "success" | "error" }) {
  const colour = { info: "border-sky-200 bg-sky-50 text-sky-900", success: "border-emerald-200 bg-emerald-50 text-emerald-900", error: "border-red-200 bg-red-50 text-red-800" }[tone];
  return <div className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${colour}`} role="status">{icon}<p>{text}</p></div>;
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, MessageCircle, Pause, Play, LogOut } from "lucide-react";
import { request } from "@/lib/api-client";
import { waitText } from "@/lib/guests/send-types";
import { LANGUAGES, LANGUAGE_NAMES, type Language } from "@/lib/i18n/messages";
import { builtInWording, renderWhatsAppMessage, WHATSAPP_KINDS, type WhatsAppKind, type WhatsAppWording } from "@/lib/i18n/whatsapp";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

type Status = {
  provider: "web" | "cloud" | "none";
  connected: boolean; state: string; paused: boolean; pausedReason?: string;
  queued: number; queuedAll?: number; etaSeconds: number; dailyCap: number; sentToday?: number;
  sendFrom: number; sendUntil: number; timeZone: string; number?: string; qr: string | null;
};

const box = "rounded-2xl border border-[#E8E1D4] bg-white p-5";
const field = "mt-1 w-full rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm";
const button = "inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] bg-white px-4 py-2 text-sm disabled:opacity-50";

const hour = (value: number) => `${String(Math.floor(value)).padStart(2, "0")}:${String(Math.round((value % 1) * 60)).padStart(2, "0")}`;
const STATE_TEXT: Record<string, { label: string; tone: string }> = {
  offline: { label: "Sending worker is not running", tone: "bg-red-100 text-red-800" },
  disconnected: { label: "Not linked", tone: "bg-amber-100 text-amber-900" },
  qr: { label: "Waiting for you to scan the QR code", tone: "bg-amber-100 text-amber-900" },
  connecting: { label: "Connecting…", tone: "bg-amber-100 text-amber-900" },
  ready: { label: "Linked and sending", tone: "bg-emerald-100 text-emerald-900" },
  paused: { label: "Paused", tone: "bg-amber-100 text-amber-900" },
};

export default function WhatsAppConnection() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<"connection" | "wording">("connection");
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);

  const [reload, setReload] = useState(0);
  const polling = status?.state === "qr" ? 3000 : 6000;

  // Checks the connection regularly; faster while a QR code is on screen, so it appears and disappears promptly.
  useEffect(() => {
    let stopped = false;
    const check = () => request<Status>("/api/admin/whatsapp")
      .then((data) => { if (!stopped) setStatus(data); })
      .catch((error) => { if (!stopped && !status) toast.error(error instanceof Error ? error.message : "Unable to load the WhatsApp connection."); });
    void check();
    const timer = setInterval(() => void check(), polling);
    return () => { stopped = true; clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `status` is only read to avoid repeating the same error
  }, [polling, reload, toast]);

  async function command(action: "pause" | "resume" | "logout") {
    if (action === "logout" && !(await confirm({ title: "Log out of WhatsApp?", message: "The linked number is disconnected from this app. Messages still waiting stay in the queue until a number is linked again. A new QR code will appear.", confirmLabel: "Log out", tone: "danger" }))) return;
    setBusy(true);
    try {
      await request<null>("/api/admin/whatsapp", { method: "POST", body: JSON.stringify({ action }) });
      toast.info(action === "logout" ? "Logging out… a new QR code will appear in a few seconds." : action === "pause" ? "Pausing…" : "Resuming…");
      setTimeout(() => setReload((current) => current + 1), 6000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to do that.");
    } finally {
      setBusy(false);
    }
  }

  const state = status ? STATE_TEXT[status.state] ?? STATE_TEXT.disconnected : null;

  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F] sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link className="inline-flex items-center gap-2 text-sm text-[#70695D]" href="/admin/weddings"><ArrowLeft size={15} />Invitation sites</Link>
        <h1 className="mt-3 font-serif text-3xl">WhatsApp</h1>
        <p className="mt-1 text-sm text-[#6F675B]">Send invitations and reminders from a WhatsApp number you link here. Free, with your own wording, no template approval.</p>

        <div className="mt-5 flex flex-wrap gap-2" role="tablist">
          {([["connection", "Connection"], ["wording", "Message wording"]] as const).map(([key, label]) => (
            <button aria-selected={tab === key} className={`rounded-full border px-4 py-2 text-sm ${tab === key ? "border-[#302B22] bg-[#302B22] text-white" : "border-[#E6E0D4] bg-white"}`} key={key} onClick={() => setTab(key)} role="tab" type="button">{label}</button>
          ))}
        </div>

        {tab === "connection" && (
          <section className="mt-6 grid gap-4">
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="note">
              <p className="font-medium">Use a number you can afford to lose.</p>
              <p className="mt-1">This uses WhatsApp Web, which WhatsApp does not officially allow for automatic sending. Messages go out one at a time, slowly and only in daytime hours to lower the risk, but the number can still be banned. Only message people who know the couple, and prefer a separate number over your personal one.</p>
            </div>

            {!status ? <p className="text-sm text-[#6F675B]">Loading…</p> : status.provider !== "web" ? (
              <div className={box}>
                <p className="font-medium">Linked-number sending is not switched on.</p>
                <p className="mt-1 text-sm text-[#6F675B]">Set <code>WHATSAPP_PROVIDER=web</code> in the web app&apos;s environment and restart it. Right now WhatsApp is {status.provider === "cloud" ? "sent through Meta's Cloud API (approved templates)" : "off"}.</p>
              </div>
            ) : (
              <div className={box}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className={`rounded-full px-3 py-1 text-sm ${state!.tone}`}>{state!.label}</span>
                  {status.number && status.connected && <span className="text-sm">Linked number: <strong>+{status.number}</strong></span>}
                </div>

                {status.state === "offline" && (
                  <div className="mt-4 text-sm">
                    <p>The worker that sends messages is not running, so nothing is sent and no QR code can appear. On the computer that will send them, run:</p>
                    <pre className="mt-2 overflow-x-auto rounded-lg bg-[#F7F4EE] p-3 text-xs">cd whatsapp-worker && npm install   (first time only){"\n"}npm run whatsapp:local</pre>
                    <p className="mt-2 text-[#6F675B]">Messages you queue meanwhile wait and go out once it is running.</p>
                  </div>
                )}

                {status.state === "qr" && status.qr && (
                  <div className="mt-4 flex flex-wrap items-start gap-6">
                    {/* The QR is a login for the number: it is a one-time data URL for this admin only. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img alt="WhatsApp link QR code" className="h-56 w-56 rounded-lg border border-[#E6E0D4]" height={224} src={status.qr} width={224} />
                    <ol className="max-w-sm list-decimal space-y-1 pl-5 text-sm">
                      <li>Open WhatsApp on the phone with the number to use.</li>
                      <li>Go to Settings, then Linked devices, then Link a device.</li>
                      <li>Point the camera at this code.</li>
                    </ol>
                  </div>
                )}
                {status.state === "qr" && !status.qr && <p className="mt-4 text-sm text-[#6F675B]">Getting a new QR code…</p>}

                {status.connected && (
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                    <div><dt className="text-xs text-[#6F675B]">Sent today</dt><dd className="text-lg">{status.sentToday ?? 0} <span className="text-xs text-[#6F675B]">of {status.dailyCap}</span></dd></div>
                    <div><dt className="text-xs text-[#6F675B]">Waiting in the queue</dt><dd className="text-lg">{status.queuedAll ?? 0}{status.queuedAll ? <span className="text-xs text-[#6F675B]"> · {waitText(status.etaSeconds)}</span> : null}</dd></div>
                    <div><dt className="text-xs text-[#6F675B]">Sending hours</dt><dd className="text-lg">{hour(status.sendFrom)}–{hour(status.sendUntil)} <span className="text-xs text-[#6F675B]">{status.timeZone}</span></dd></div>
                  </dl>
                )}

                {status.paused && status.pausedReason && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{status.pausedReason}</p>}

                {status.connected && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {status.paused
                      ? <button className={button} disabled={busy} onClick={() => void command("resume")} type="button"><Play size={14} />Resume sending</button>
                      : <button className={button} disabled={busy} onClick={() => void command("pause")} type="button"><Pause size={14} />Pause sending</button>}
                    <button className={`${button} text-red-700`} disabled={busy} onClick={() => void command("logout")} type="button"><LogOut size={14} />Log out</button>
                  </div>
                )}
                {(status.state === "qr" || status.state === "disconnected") && (
                  <div className="mt-4"><button className={`${button} text-red-700`} disabled={busy} onClick={() => void command("logout")} type="button"><LogOut size={14} />Reset the link</button></div>
                )}
              </div>
            )}
          </section>
        )}

        {tab === "wording" && <Wording />}
      </div>
    </main>
  );
}

const SAMPLE_LINK = "https://your-site.com/invite/…";
const KIND_LABEL: Record<WhatsAppKind, string> = { invitation: "Invitation message", reminder: "Reminder message" };

/** The admin's default wording per language. Empty boxes use the built-in text. */
function Wording() {
  const toast = useToast();
  const [wording, setWording] = useState<WhatsAppWording | null>(null);
  const [language, setLanguage] = useState<Language>("en");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    request<{ wording: WhatsAppWording }>("/api/admin/whatsapp/templates").then((data) => setWording(data.wording)).catch((error) => toast.error(error instanceof Error ? error.message : "Unable to load the wording."));
  }, [toast]);

  const set = (kind: WhatsAppKind, value: string) => setWording((current) => ({ ...current, [language]: { ...current?.[language], [kind]: value } }));

  async function save() {
    setSaving(true);
    try {
      const data = await request<{ wording: WhatsAppWording }>("/api/admin/whatsapp/templates", { method: "PUT", body: JSON.stringify({ wording }) });
      setWording(data.wording);
      toast.success("WhatsApp wording saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save the wording.");
    } finally {
      setSaving(false);
    }
  }

  if (!wording) return <p className="mt-6 text-sm text-[#6F675B]">Loading…</p>;
  const site = { eventType: "wedding", groomName: "Kasun", brideName: "Nadeesha", language };
  const guest = { guestType: "individual" as const, primaryGuestName: "Sandun" };

  return (
    <section className="mt-6 grid gap-4">
      <div className={box}>
        <p className="text-sm">This is the default text for every site. Each couple can write their own for their guests. Leave a box empty to use the built-in text. Guests get the language set on their invitation site.</p>
        <p className="mt-2 text-xs text-[#6F675B]">Placeholders: <code>{"{guest}"}</code> the guest&apos;s name · <code>{"{couple}"}</code> the couple&apos;s names (or the event title) · <code>{"{event}"}</code> a full phrase like &quot;the wedding of Kasun &amp; Nadeesha&quot; · <code>{"{link}"}</code> their private link (required)</p>
        <div className="mt-3 flex flex-wrap gap-2" role="tablist">
          {LANGUAGES.map((code) => (
            <button aria-selected={language === code} className={`rounded-full border px-4 py-1.5 text-sm ${language === code ? "border-[#302B22] bg-[#302B22] text-white" : "border-[#E6E0D4] bg-white"}`} key={code} onClick={() => setLanguage(code)} role="tab" type="button">{LANGUAGE_NAMES[code]}</button>
          ))}
        </div>
      </div>

      {WHATSAPP_KINDS.map((kind) => {
        const value = wording[language]?.[kind] ?? "";
        const shown = value.trim() ? value : builtInWording(language, kind, true);
        let preview = "";
        try { preview = renderWhatsAppMessage({ kind, site, guest, link: SAMPLE_LINK, admin: { [language]: { [kind]: value } } }); } catch { preview = ""; }
        return (
          <div className={box} key={kind}>
            <label className="text-sm font-medium" htmlFor={`wa-${kind}`}>{KIND_LABEL[kind]} ({LANGUAGE_NAMES[language]})</label>
            <textarea className={`${field} min-h-32 font-sans`} id={`wa-${kind}`} maxLength={800} onChange={(event) => set(kind, event.target.value)} placeholder={builtInWording(language, kind, true)} value={value} />
            <p className="mt-3 flex items-center gap-1.5 text-xs text-[#6F675B]"><MessageCircle size={13} />Preview for a wedding{value.trim() ? "" : " (built-in text)"}</p>
            <pre className="mt-1 whitespace-pre-wrap rounded-xl bg-[#DCF8C6] p-3 font-sans text-sm" aria-label="Message preview">{preview || shown}</pre>
          </div>
        );
      })}

      <div><button className="rounded-full bg-[#302B22] px-6 py-3 text-sm text-white disabled:opacity-50" disabled={saving} onClick={() => void save()} type="button">{saving ? "Saving…" : "Save wording"}</button></div>
    </section>
  );
}

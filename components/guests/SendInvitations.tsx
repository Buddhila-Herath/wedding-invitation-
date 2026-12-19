"use client";

import { useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";
import { request } from "@/lib/api-client";
import { REMINDER_COOLDOWN_MS, SEND_BATCH, waitText, type Channel, type QueueInfo, type SendOptions, type SendRecipient, type SendResult } from "@/lib/guests/send-types";
import WhatsAppWording from "@/components/guests/WhatsAppWording";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

const choices = [
  { value: "email", label: "Email", channels: ["email"] },
  { value: "whatsapp", label: "WhatsApp", channels: ["whatsapp"] },
  { value: "both", label: "Both", channels: ["email", "whatsapp"] },
] satisfies { value: string; label: string; channels: Channel[] }[];

const pill = "rounded-full border border-[#E6E0D4] bg-white px-4 py-2 text-xs disabled:opacity-40";

/** Pick guests and send their invitations by email, WhatsApp or both. */
export default function SendInvitations({ url, onSent, refreshKey, wordingUrl }: { url: string; onSent: () => void; /** Changes whenever the guest list changes, so this panel can update itself. */ refreshKey: number; /** Where the owner edits their own WhatsApp wording (couples only). */ wordingUrl?: string }) {
  const confirm = useConfirm();
  const toast = useToast();
  const [options, setOptions] = useState<SendOptions | null>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [choice, setChoice] = useState("email");
  const [mode, setMode] = useState<"invitation" | "reminder">("invitation");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Map<string, SendResult>>(new Map());
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const known = useRef<Set<string>>(new Set());
  const openRef = useRef(false);
  const firstKey = useRef(refreshKey);
  // The parent passes a new function every render; the polling timer below must not restart because of that.
  const sentRef = useRef(onSent);
  useEffect(() => { sentRef.current = onSent; });

  const channels: Channel[] = choices.find((item) => item.value === choice)!.channels;
  const reminder = mode === "reminder";
  const enabled = (channel: Channel) => (channel === "email" ? options?.emailEnabled : reminder ? options?.whatsAppReminderEnabled : options?.whatsAppEnabled);
  const routes = (guest: SendRecipient) => channels.filter((channel) => enabled(channel) && (channel === "email" ? guest.email : guest.phone));

  /** Loads the list. With pickNew, guests that were not on the list before are ticked for you. */
  async function load(pickNew = false) {
    const data = await request<SendOptions>(url);
    const fresh = pickNew ? data.guests.filter((guest) => !known.current.has(guest.id)).map((guest) => guest.id) : [];
    known.current = new Set(data.guests.map((guest) => guest.id));
    setOptions(data);
    if (fresh.length) setPicked((current) => new Set([...current, ...fresh]));
    return data;
  }

  // A guest was added, edited or removed elsewhere on the page: bring this list up to date.
  useEffect(() => {
    if (refreshKey === firstKey.current || !openRef.current) return;
    firstKey.current = refreshKey;
    load(true).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load only reads the url and refs
  }, [refreshKey]);

  // WhatsApp through the linked number is queued and sent one at a time: keep an eye on the queue while it has messages.
  const waiting = options?.queue?.queued ?? 0;
  useEffect(() => {
    if (!open || !waiting) return;
    const timer = setInterval(() => {
      request<{ queue: QueueInfo }>(`${url}${url.includes("?") ? "&" : "?"}queue=1`)
        .then(async (data) => {
          setOptions((current) => (current ? { ...current, queue: data.queue } : current));
          // Something went out (or failed): bring the guest statuses up to date, here and in the guest list behind this panel.
          if (data.queue.queued !== waiting) {
            await load();
            sentRef.current();
          }
        })
        .catch(() => undefined);
    }, 10_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load only reads the url and refs
  }, [open, waiting, url]);

  async function show() {
    setOpen(true);
    openRef.current = true;
    known.current = new Set();
    setPicked(new Set());
    setResults(new Map());
    setMessage("");
    setSearch("");
    try {
      const data = await load();
      setChoice(data.emailEnabled ? "email" : "whatsapp");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load the guests.");
    }
  }

  const guests = options?.guests ?? [];
  // A reminder is only for guests who have not replied.
  const shown = guests.filter((guest) => guest.name.toLowerCase().includes(search.trim().toLowerCase()) && (!reminder || guest.rsvpStatus === "pending"));
  const waitingReply = guests.filter((guest) => guest.rsvpStatus === "pending").length;
  const chosen = guests.filter((guest) => picked.has(guest.id));
  const reachable = chosen.filter((guest) => routes(guest).length);
  const count = (channel: Channel) => reachable.filter((guest) => routes(guest).includes(channel)).length;
  const notSent = (guest: SendRecipient) => guest.rsvpStatus === "pending" && routes(guest).some((channel) => {
    const status = channel === "email" ? guest.emailStatus : guest.whatsAppStatus;
    return status !== "sent" && status !== "queued";
  });

  /** Switching between invitations and reminders starts the choice again, so nobody is picked by accident. */
  function switchMode(next: "invitation" | "reminder") {
    setMode(next);
    setPicked(new Set());
    setResults(new Map());
    setMessage("");
    // WhatsApp reminders need their own message template; fall back to email when it is missing.
    if (next === "reminder" && choice !== "email" && !options?.whatsAppReminderEnabled) setChoice("email");
  }

  function toggle(id: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function send() {
    const parts = channels.filter(enabled).map((channel) => `${count(channel)} by ${channel === "email" ? "email" : "WhatsApp"}`);
    const skipped = chosen.length - reachable.length;
    const slow = channels.includes("whatsapp") && options?.whatsAppQueued && count("whatsapp") > 0;
    const note = slow ? ` WhatsApp messages go out one at a time with pauses (roughly one a minute), so ${count("whatsapp")} will take a while. You can close this page.` : "";
    if (!(await confirm({ title: reminder ? "Send reminders?" : "Send invitations?", message: `Send ${parts.join(" and ")}?${skipped ? ` ${skipped} will be skipped (no contact for this).` : ""}${reminder ? " Only guests who have not replied are reminded, and nobody more than once a day." : ""} Each person gets a new link, so a link sent to them before stops working${slow ? " once their message is delivered" : ""}.${note}`, confirmLabel: slow ? "Queue" : "Send" }))) return;
    setSending(true);
    setResults(new Map());
    const all = new Map<string, SendResult>();
    try {
      for (let start = 0; start < reachable.length; start += SEND_BATCH) {
        setMessage(`Sending ${start + 1} of ${reachable.length}...`);
        const batch = reachable.slice(start, start + SEND_BATCH).map((guest) => guest.id);
        const data = await request<{ results: SendResult[] }>(url, { method: "POST", body: JSON.stringify({ ids: batch, channels, kind: mode }) });
        for (const result of data.results) all.set(result.id, result);
        setResults(new Map(all));
        // A bad key or a used-up daily limit would fail for everyone.
        const tried = data.results.filter((result) => !result.skipped);
        if (tried.length > 2 && tried.every((result) => result.email !== "sent" && result.whatsapp !== "sent" && result.whatsapp !== "queued")) break;
      }
      const values = [...all.values()];
      const total = (channel: Channel, status: string) => values.filter((result) => result[channel] === status).length;
      const summary = channels.filter(enabled).map((channel) => `${channel === "email" ? "Email" : "WhatsApp"}: ${total(channel, "sent")} sent, ${channel === "whatsapp" && total(channel, "queued") ? `${total(channel, "queued")} queued, ` : ""}${total(channel, "failed")} failed`);
      const left = reachable.length - all.size;
      const held = values.filter((result) => result.skipped).length;
      setMessage("");
      const text = `${summary.join(". ")}.${held ? ` ${held} reminded recently, left out.` : ""}${left ? ` Not sent: ${left} (stopped early${reminder ? " or replied in the meantime" : ""}).` : ""}`;
      if (values.some((result) => result.email === "failed" || result.whatsapp === "failed") || left) toast.error(text); else toast.success(text);
    } catch (error) {
      setMessage("");
      toast.error(error instanceof Error ? error.message : "Unable to send the invitations.");
    } finally {
      await load().catch(() => undefined);
      setSending(false);
      onSent();
    }
  }

  if (!open) {
    return (
      <button className="inline-flex items-center gap-2 rounded-full border border-[#D9C99E] bg-white px-5 py-3 text-sm" onClick={() => void show()} type="button">
        <Send size={15} aria-hidden="true" /> Send invitations or reminders
      </button>
    );
  }

  return (
    <section aria-label="Send invitations" className="rounded-2xl border border-[#D9C99E] bg-[#FBF8EF] p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl">{reminder ? "Send reminders" : "Send invitations"}</h2>
        <button aria-label="Close" className="p-2" disabled={sending} onClick={() => setOpen(false)} type="button"><X size={18} /></button>
      </div>

      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="What to send">
        {([["invitation", "Invitations"], ["reminder", `Reminders${options ? ` (${waitingReply} waiting)` : ""}`]] as const).map(([value, label]) => (
          <button
            aria-checked={mode === value}
            className={mode === value ? `${pill} border-[#302B22]! bg-[#302B22]! text-white` : pill}
            disabled={sending}
            key={value}
            onClick={() => switchMode(value)}
            role="radio"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {reminder && <p className="mt-2 text-xs text-[#6F675B]">A friendly nudge to guests who have not replied. Guests who already replied are never reminded, and nobody gets more than one reminder a day.</p>}

      {options && !options.emailEnabled && !options.whatsAppEnabled ? (
        <p className="mt-2 text-sm" role="status">{options.whatsAppQueued && options.whatsAppNote ? options.whatsAppNote : "Email and automatic WhatsApp are not set up yet."}</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Send by">
            {choices.map((item) => (
              <button
                aria-checked={choice === item.value}
                className={choice === item.value ? `${pill} border-[#302B22]! bg-[#302B22]! text-white` : pill}
                disabled={sending || !item.channels.every((channel) => enabled(channel as Channel))}
                key={item.value}
                onClick={() => setChoice(item.value)}
                role="radio"
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>

          {options?.whatsAppQueued && !options.whatsAppEnabled && options.whatsAppNote && <p className="mt-2 text-xs text-amber-800" role="status">{options.whatsAppNote}</p>}
          {options?.whatsAppQueued && options.queue && options.queue.connected && (
            <p className="mt-2 text-xs text-[#6F675B]" role="status">
              WhatsApp messages go out one at a time, between {String(Math.floor(options.queue.sendFrom)).padStart(2, "0")}:00 and {String(Math.floor(options.queue.sendUntil)).padStart(2, "0")}:00.
              {options.queue.queued > 0 ? ` ${options.queue.queued} of yours ${options.queue.queued === 1 ? "is" : "are"} waiting (${waitText(options.queue.etaSeconds)}).` : ""}
              {options.queue.paused ? " Sending is paused by the platform, so messages will wait." : ""}
            </p>
          )}
          <input aria-label="Search guests to send to" className="mt-3 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-2 text-sm" onChange={(event) => setSearch(event.target.value)} placeholder="Search names" value={search} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={pill} disabled={sending} onClick={() => setPicked(new Set([...picked, ...shown.map((guest) => guest.id)]))} type="button">Select all</button>
            {reminder
              ? <button className={pill} disabled={sending} onClick={() => setPicked(new Set(shown.filter((guest) => !guest.remindedAt || Date.now() - Date.parse(guest.remindedAt) >= REMINDER_COOLDOWN_MS).map((guest) => guest.id)))} type="button">Select who can be reminded</button>
              : <button className={pill} disabled={sending} onClick={() => setPicked(new Set(shown.filter(notSent).map((guest) => guest.id)))} type="button">Select not sent yet</button>}
            <button className={pill} disabled={sending || !picked.size} onClick={() => setPicked(new Set())} type="button">Clear</button>
          </div>

          <ul className="mt-2 max-h-80 divide-y divide-[#F0ECE4] overflow-y-auto rounded-xl border border-[#E8E1D4] bg-white">
            {shown.map((guest) => {
              const result = results.get(guest.id);
              return (
                <li key={guest.id}>
                  <label className="flex cursor-pointer gap-3 px-4 py-3">
                    <input checked={picked.has(guest.id)} className="mt-1 h-4 w-4" disabled={sending} onChange={() => toggle(guest.id)} type="checkbox" />
                    <span className="min-w-0 text-sm">
                      <span className="block font-medium">{guest.name}</span>
                      <span className="block break-all text-xs text-[#6F675B]">{[guest.email, guest.phone].filter(Boolean).join(" · ") || "No email or +number"}</span>
                      <span className="block text-xs text-[#6F675B]">
                        {[guest.emailStatus && `Email ${guest.emailStatus}`, guest.whatsAppStatus && `WhatsApp ${guest.whatsAppStatus}`, guest.opened ? "Opened" : "Not opened yet", guest.remindedAt && `Reminded ${new Date(guest.remindedAt).toLocaleDateString("en", { day: "numeric", month: "short" })}`].filter(Boolean).join(" · ")}
                        {picked.has(guest.id) && !routes(guest).length && !result ? <span className="block text-amber-700">Will be skipped</span> : null}
                      </span>
                      {result?.error && <span className="block text-xs text-red-700">{result.error}</span>}
                      {result?.skipped && <span className="block text-xs text-amber-700">{result.skipped}</span>}
                    </span>
                  </label>
                </li>
              );
            })}
            {!shown.length && <li className="px-4 py-6 text-center text-sm text-[#6F675B]">{options ? "No guests to show." : "Loading..."}</li>}
          </ul>

          <button className="mt-3 w-full rounded-full bg-[#302B22] px-5 py-3 text-sm text-white disabled:opacity-50" disabled={sending || !reachable.length} onClick={() => void send()} type="button">
            {sending ? "Sending..." : `${reminder ? "Remind" : "Send to"} ${reachable.length} of ${chosen.length} selected`}
          </button>
        </>
      )}
      {message && <p className="mt-3 text-sm" role="status">{message}</p>}
      {wordingUrl && options?.whatsAppQueued && <WhatsAppWording url={wordingUrl} />}
    </section>
  );
}

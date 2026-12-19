"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Copy, Download, Link2, Link2Off as LinkOff, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { guestName, type Guest } from "@/components/admin/guest-types";
import { request } from "@/lib/api-client";
import { listQuery, Pager } from "@/components/admin/ListTools";
import SendInvitations from "@/components/guests/SendInvitations";
import GuestImport from "@/components/admin/GuestImport";
import CoupleTemplates from "@/components/couple/CoupleTemplates";
import { internationalNumber, whatsAppUrl } from "@/lib/guests/share";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useStatusToasts } from "@/components/ui/Toast";

type Wedding = { groomName: string; brideName: string; templateId: string; wishesEnabled: boolean };
type Wish = { id: string; name: string; message: string };
type Paging = { pageCount: number; stats: { all: number; accepted: number; declined: number; pending: number; people: number }; replyMessages: Guest[] };
const filters = [["all", "All"], ["accepted", "Coming"], ["declined", "Not coming"], ["pending", "No reply"]] as const;
const control = "mt-1 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal";
const empty = { guestType: "individual", primaryGuestName: "", secondaryGuestName: "", familyName: "", phone: "", email: "" };

/** The couple's guest list. `embedded` drops the page frame for use inside the account dashboard. */
export default function CoupleGuests({ token, embedded = false, liveVersion = 0 }: { token: string; embedded?: boolean; liveVersion?: number }) {
  const confirm = useConfirm();
  const [wedding, setWedding] = useState<Wedding | null>(null);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [form, setForm] = useState(empty);
  const [share, setShare] = useState<{ name: string; phone: string; url: string } | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [editing, setEditing] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useStatusToasts(error, notice);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState(1);
  const [paging, setPaging] = useState<Paging>({ pageCount: 1, stats: { all: 0, accepted: 0, declined: 0, pending: 0, people: 0 }, replyMessages: [] });
  /** The search text, once typing has stopped. */
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const [canEmail, setCanEmail] = useState(false);
  const [canWhatsApp, setCanWhatsApp] = useState(false);
  const api = `/api/couple/${encodeURIComponent(token)}`;

  useEffect(() => {
    const controller = new AbortController();
    request<Paging & { wedding: Wedding; wishes: Wish[]; guests: Guest[]; emailEnabled: boolean; whatsAppEnabled: boolean }>(`${api}${listQuery({ q: query, status: filter }) || "?"}&page=${page}`.replace("?&", "?"), { signal: controller.signal })
      .then((data) => {
        setWedding(data.wedding);
        setGuests(data.guests);
        setPaging(data);
        // Removing the last guest on a page leaves it empty.
        if (page > data.pageCount) setPage(data.pageCount);
        setWishes(data.wishes);
        setCanEmail(data.emailEnabled);
        setCanWhatsApp(data.whatsAppEnabled);
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load your guests.");
      });
    return () => controller.abort();
  // liveVersion: a guest replied or left a wish (see CoupleDashboard); reload so counts and rows stay current.
  }, [api, version, liveVersion, page, query, filter]);

  async function attempt(action: () => Promise<void>) {
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await action();
      setVersion((current) => current + 1);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void attempt(async () => {
      const { guestType, primaryGuestName, secondaryGuestName, familyName, phone, email: address } = form;
      const details = JSON.stringify({
          guestType,
          primaryGuestName,
          ...(guestType === "couple" ? { secondaryGuestName } : {}),
          ...(guestType === "family" && familyName ? { familyName } : {}),
          ...(phone ? { phone } : {}),
          ...(address.trim() ? { email: address.trim() } : {}),
      });
      if (editing) {
        await request(`${api}/guests/${editing}`, { method: "PATCH", body: details });
        setNotice("Guest saved.");
        setEditing("");
        setForm(empty);
        return;
      }
      const created = await request<{ guest: Guest; invitationUrl: string; email?: string }>(api, { method: "POST", body: details });
      const { email } = created;
      setNotice("Guest added." + (email === "sent" ? " The invitation was emailed too." : email === "failed" ? " The email could not be sent, so share the link yourself." : ""));
      setShare({ name: guestName(created.guest), phone, url: created.invitationUrl });
      setForm(empty);
    });
  }

  function edit(guest: Guest) {
    setEditing(guest.id);
    setForm({ guestType: guest.guestType, primaryGuestName: guest.primaryGuestName, secondaryGuestName: guest.secondaryGuestName ?? "", familyName: guest.familyName ?? "", phone: guest.phone ?? "", email: guest.email ?? "" });
    document.getElementById("guest-form")?.scrollIntoView({ behavior: "smooth" });
  }

  async function newLink(guest: Guest) {
    if (!(await confirm({ title: "Make a new link?", message: `${guestName(guest)} gets a new link. The link you sent before will stop working.`, confirmLabel: "Make new link", tone: "danger" }))) return;
    void attempt(async () => {
      const data = await request<{ invitationUrl: string; email?: string }>(`${api}/guests/${guest.id}`, { method: "POST" });
      const { email } = data;
      setNotice("New link made." + (email === "sent" ? " The invitation was emailed too." : email === "failed" ? " The email could not be sent, so share the link yourself." : ""));
      setShare({ name: guestName(guest), phone: guest.phone ?? "", url: data.invitationUrl });
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function sendAutomatically(url: string) {
    void attempt(async () => {
      const data = await request<{ queued?: boolean } | null>(`${api}/whatsapp`, { method: "POST", body: JSON.stringify({ link: url }) });
      setNotice(data?.queued ? "Added to the WhatsApp queue. Messages go out one at a time." : "WhatsApp accepted the message.");
    });
  }

  async function setLink(guest: Guest, on: boolean) {
    if (!on && !(await confirm({ title: "Switch off this link?", message: `${guestName(guest)}'s invitation link will show “not found” until you switch it on again. Their reply so far is kept.`, confirmLabel: "Switch off", tone: "danger" }))) return;
    void attempt(async () => {
      await request(`${api}/guests/${guest.id}/${on ? "reactivate" : "revoke"}`, { method: "POST" });
      setNotice(on ? "The link works again." : "The link is switched off.");
    });
  }

  async function remove(guest: Guest) {
    if (!(await confirm({ title: "Remove this guest?", message: `${guestName(guest)} will be removed and their invitation link will stop working.`, confirmLabel: "Remove", tone: "danger" }))) return;
    void attempt(async () => {
      await request(`${api}/guests/${guest.id}`, { method: "DELETE" });
      setNotice("Guest removed.");
    });
  }

  function openWishes(wishesEnabled: boolean) {
    void attempt(async () => {
      await request(api, { method: "PATCH", body: JSON.stringify({ wishesEnabled }) });
      setNotice(wishesEnabled ? "Guests can now leave wishes on the invitation." : "Wishes are now closed.");
    });
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied.");
    } catch {
      setError("Press and hold the link to copy it.");
    }
  }

  if (!wedding) {
    if (embedded) return <p aria-busy="true" className="flex min-h-[44rem] items-start justify-center py-6 text-center text-sm text-[#70695D]">{error || "Loading your guests..."}</p>;
    return <main className="flex min-h-screen items-center justify-center bg-[#F7F4EE] px-6 text-center text-sm text-[#29251F]">{error || "Loading your guests..."}</main>;
  }

  const Frame = embedded ? "div" : "main";
  const { stats, replyMessages, pageCount } = paging;
  const messages = [
    ...wishes.map((wish) => ({ ...wish, kind: "Wish" })),
    ...replyMessages.map((guest) => ({ id: `reply-${guest.id}`, name: guestName(guest), message: guest.rsvpMessage!, kind: "With reply" })),
  ];

  return (
    <Frame className={embedded ? "text-[#29251F]" : "min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F]"}>
      <div className={embedded ? "space-y-5" : "mx-auto max-w-xl space-y-5"}>
{!embedded && (
        <header className="text-center">
          <h1 className="font-serif text-3xl">{wedding.groomName} &amp; {wedding.brideName}</h1>
          <p className="mt-1 text-sm text-[#70695D]">Invite your guests. Keep this page’s link to yourselves.</p>
        </header>
        )}

        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {([["Invitations", stats.all], ["People coming", stats.people], ["Accepted", stats.accepted], ["Not coming", stats.declined], ["No reply", stats.pending]] as const).map(([label, value]) => (
            <div className="rounded-2xl border border-[#E8E1D4] bg-white p-3 text-center" key={label}>
              <dt className="text-xs text-[#6F675B]">{label}</dt>
              <dd className="font-serif text-2xl">{value}</dd>
            </div>
          ))}
        </dl>

        {!embedded && <CoupleTemplates api={api} current={wedding.templateId} onChosen={() => setVersion((current) => current + 1)} />}


        {share && (
          <section className="rounded-2xl border border-[#D9C99E] bg-[#FBF8EF] p-4">
            <p className="text-sm font-semibold">Invitation for {share.name}</p>
            <p className="mt-1 text-xs text-[#6F675B]">Send it now. The link cannot be shown again, but you can make a new one.</p>
            <input aria-label="Invitation link" className={`${control} text-sm`} onFocus={(event) => event.currentTarget.select()} readOnly value={share.url} />
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="inline-flex items-center gap-2 rounded-full bg-[#1F7A4D] px-5 py-3 text-sm text-white" href={whatsAppUrl(share.phone, wedding, share.url)} rel="noreferrer" target="_blank"><MessageCircle size={16} /> Send on WhatsApp</a>
              {canWhatsApp && internationalNumber(share.phone) && <button className="inline-flex items-center gap-2 rounded-full border border-[#1F7A4D] bg-white px-5 py-3 text-sm text-[#1F7A4D] disabled:opacity-60" disabled={saving} onClick={() => sendAutomatically(share.url)} type="button">Send automatically</button>}
              <button className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] bg-white px-5 py-3 text-sm" onClick={() => void copy(share.url)} type="button"><Copy size={15} /> Copy</button>
            </div>
          </section>
        )}

        <form className="space-y-3 rounded-2xl border border-[#E8E1D4] bg-white p-4 text-sm font-medium" id="guest-form" onSubmit={add}>
          <h2 className="font-serif text-xl font-normal">{editing ? "Edit guest" : "Add a guest"}</h2>
          <label className="block">Invitation for
            <select className={control} onChange={(event) => setForm({ ...form, guestType: event.target.value })} value={form.guestType}>
              <option value="individual">One person</option>
              <option value="couple">A couple</option>
              <option value="family">A family</option>
            </select>
          </label>
          <label className="block">Guest name<input className={control} maxLength={100} onChange={(event) => setForm({ ...form, primaryGuestName: event.target.value })} required value={form.primaryGuestName} /></label>
          {form.guestType === "couple" && <label className="block">Partner’s name<input className={control} maxLength={100} onChange={(event) => setForm({ ...form, secondaryGuestName: event.target.value })} required value={form.secondaryGuestName} /></label>}
          {form.guestType === "family" && <label className="block">Family name (optional)<input className={control} maxLength={100} onChange={(event) => setForm({ ...form, familyName: event.target.value })} value={form.familyName} /></label>}
          <label className="block">WhatsApp number (optional)
            <input className={control} maxLength={40} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="+94 77 123 4567" type="tel" value={form.phone} />
            <span className="mt-1 block text-xs font-normal text-[#6F675B]">Start with + and the country code to open their chat directly.</span>
          </label>
          <label className="block">Email (optional)
            <input className={control} maxLength={254} onChange={(event) => setForm({ ...form, email: event.target.value })} type="email" value={form.email} />
            {canEmail && !editing && <span className="mt-1 block text-xs font-normal text-[#6F675B]">The invitation is emailed as soon as you add them.</span>}
          </label>
          <button className="w-full rounded-full bg-[#302B22] px-5 py-3 text-white disabled:opacity-60" disabled={saving} type="submit">{saving ? "Please wait..." : editing ? "Save changes" : "Add and create invitation"}</button>
          {editing && <button className="w-full text-xs font-normal underline" onClick={() => { setEditing(""); setForm(empty); }} type="button">Cancel</button>}
        </form>

        <GuestImport onImported={async () => setVersion((current) => current + 1)} url={`${api}/import`} wedding={wedding} />

        {stats.all > 0 && <a className="mr-2 inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] bg-white px-5 py-3 text-sm" download href={`${api}/export`}><Download aria-hidden="true" size={15} /> Download list for Excel</a>}

        {stats.all > 0 && <SendInvitations onSent={() => setVersion((current) => current + 1)} refreshKey={version} url={`${api}/send`} wordingUrl={`${api}/whatsapp/message`} />}

        <section className="rounded-2xl border border-[#E8E1D4] bg-white">
          <input aria-label="Search guests" className="w-full rounded-t-2xl border-b border-[#EEE9E0] px-4 py-3 text-sm" onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search names" value={search} />
          <div aria-label="Filter by reply" className="flex flex-wrap gap-2 border-b border-[#EEE9E0] px-4 py-3" role="group">
            {filters.map(([value, label]) => (
              <button aria-pressed={filter === value} className={`rounded-full border px-3 py-2 text-xs ${filter === value ? "border-[#302B22] bg-[#302B22] text-white" : "border-[#E6E0D4]"}`} key={value} onClick={() => { setFilter(value); setPage(1); }} type="button">
                {label} ({stats[value]})
              </button>
            ))}
          </div>
          <ul className="divide-y divide-[#F0ECE4]">
            {guests.map((guest) => (
              <li className="p-4" key={guest.id}>
                <p className="font-medium">{guestName(guest)}</p>
                <p className="mt-1 text-xs text-[#6F675B]">
                  {guest.invitationStatus === "revoked" ? "Invitation switched off" : guest.rsvpStatus === "accepted" ? `Attending (${guest.rsvpCount})` : guest.rsvpStatus === "declined" ? "Cannot come" : "No reply yet"}
                  {guest.phone ? ` · ${guest.phone}` : ""}
                  {guest.emailStatus === "sent" ? " · Emailed" : guest.emailStatus === "failed" ? " · Email failed" : ""}
                  {guest.whatsAppStatus === "sent" ? " · WhatsApp sent" : guest.whatsAppStatus === "queued" ? " · WhatsApp queued" : guest.whatsAppStatus === "failed" ? " · WhatsApp failed" : ""}
                  {guest.invitationStatus === "active" && ` · ${guest.viewCount ? `Opened${guest.viewCount > 1 ? ` ${guest.viewCount} times` : ""}${guest.lastViewedAt ? `, last ${new Date(guest.lastViewedAt).toLocaleDateString("en", { day: "numeric", month: "short" })}` : ""}` : "Not opened yet"}`}
                  {guest.reminderSentAt && ` · Reminded ${new Date(guest.reminderSentAt).toLocaleDateString("en", { day: "numeric", month: "short" })}`}
                </p>
                {guest.rsvpMessage && <p className="mt-1 text-xs italic">“{guest.rsvpMessage}”</p>}
                <div className="mt-2 flex gap-2">
                  {guest.invitationStatus === "active" && <button className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#E6E0D4] px-3 text-xs" disabled={saving} onClick={() => newLink(guest)} type="button"><Link2 size={13} /> Send again</button>}
                  <button aria-label={`Edit ${guestName(guest)}`} className="inline-flex min-h-10 items-center rounded-lg border border-[#E6E0D4] px-3" disabled={saving} onClick={() => edit(guest)} type="button"><Pencil size={14} /></button>
                  {guest.invitationStatus === "active"
                    ? <button aria-label={`Switch off link for ${guestName(guest)}`} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-[#E6E0D4] px-3 text-xs" disabled={saving} onClick={() => void setLink(guest, false)} type="button"><LinkOff size={13} /> Switch off link</button>
                    : <button aria-label={`Switch on link for ${guestName(guest)}`} className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-emerald-200 px-3 text-xs text-emerald-800" disabled={saving} onClick={() => void setLink(guest, true)} type="button"><Link2 size={13} /> Switch on link</button>}
                  <button aria-label={`Remove ${guestName(guest)}`} className="inline-flex min-h-10 items-center rounded-lg border border-red-100 px-3 text-red-700" disabled={saving} onClick={() => remove(guest)} type="button"><Trash2 size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
          {!guests.length && <p className="p-6 text-center text-sm text-[#6F675B]">{stats.all ? "No guests match." : "No guests yet. Add your first one above."}</p>}
          <div className="pb-3"><Pager onPage={setPage} page={page} pageCount={pageCount} /></div>
        </section>

        <section className="rounded-2xl border border-[#E8E1D4] bg-white p-4">
          <h2 className="font-serif text-xl">Messages and wishes ({messages.length})</h2>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input checked={wedding.wishesEnabled} className="h-4 w-4" disabled={saving} onChange={(event) => openWishes(event.target.checked)} type="checkbox" />
            Show a wishes wall on the invitation, where guests’ wishes are visible to everyone
          </label>
          <ul className="mt-2 divide-y divide-[#F0ECE4]">
            {messages.map((item) => (
              <li className="py-3 text-sm" key={item.id}>
                <p className="font-medium">{item.name} <span className="text-xs font-normal text-[#6F675B]">· {item.kind}</span></p>
                <p className="mt-1 break-words italic">“{item.message}”</p>
              </li>
            ))}
          </ul>
          {!messages.length && <p className="mt-2 text-sm text-[#6F675B]">Nothing yet. Messages from your guests appear here.</p>}
        </section>
      </div>
    </Frame>
  );
}

"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { listQuery, Pager, SearchBox } from "@/components/admin/ListTools";
import SoundToggle from "@/components/realtime/SoundToggle";
import { useLiveEvents } from "@/components/realtime/useLiveEvents";
import { useToast } from "@/components/ui/Toast";
import { request } from "@/lib/api-client";
import type { WeddingTemplateDefinition } from "@/lib/types";
import { isWedding } from "@/lib/wedding/events";
import { CUSTOM_STARTER_ID, KIND_LABELS, REQUEST_STATUSES, STATUS_LABELS, type RequestView } from "@/lib/wedding/requests";

const field = "mt-1 w-full rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm";

export default function RequestsManager() {
  const toast = useToast();
  const [requests, setRequests] = useState<RequestView[] | null>(null);
  const [templates, setTemplates] = useState<WeddingTemplateDefinition[]>([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState({ pageCount: 1, total: 0 });
  const searchRequests = useCallback((text: string) => { setSearch(text); setPage(1); }, []);

  const load = useCallback(() => {
    request<{ requests: RequestView[]; pageCount: number; total: number }>(`/api/admin/requests${listQuery({ status: filter, q: search, page })}`)
      .then((data) => {
        setRequests(data.requests); setPages(data);
        if (page > data.pageCount) setPage(data.pageCount);
      })
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Unable to load the requests."));
  }, [filter, search, page, toast]);
  useEffect(load, [load]);
  useEffect(() => {
    request<{ templates: WeddingTemplateDefinition[] }>("/api/admin/templates").then((data) => setTemplates(data.templates.filter((template) => !isWedding(template)))).catch(() => undefined);
  }, []);

  // AdminAlerts plays the sound; this page only refreshes its list.
  const live = useLiveEvents({ as: "admin", onEvent: (message) => { if (message.event === "request.submitted") load(); }, poll: load });

  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#29251F] sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link className="inline-flex items-center gap-2 text-sm text-[#70695D]" href="/admin/weddings"><ArrowLeft size={15} />Invitation sites</Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <h1 className="font-serif text-3xl">Custom requests</h1>
          <SoundToggle status={live} />
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">Status
            <select className={field} onChange={(event) => { setFilter(event.target.value); setPage(1); }} value={filter}>
              <option value="all">All</option>
              {REQUEST_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
            </select>
          </label>
          <SearchBox label="Name, email or event" onSearch={searchRequests} />
        </div>
        {!requests ? <p className="mt-6 text-sm text-[#81796C]">Loading requests...</p> : !requests.length ? <p className="mt-6 text-sm text-[#81796C]">No requests here.</p> : (
          <ul className="mt-6 space-y-4">
            {requests.map((item) => <RequestCard item={item} key={`${item.id}-${item.status}-${item.messages.length}-${item.assigned}`} onChanged={load} templates={templates} />)}
          </ul>
        )}
        {requests && <Pager onPage={setPage} page={page} pageCount={pages.pageCount} total={pages.total} />}
      </div>
    </main>
  );
}

function RequestCard({ item, templates, onChanged }: { item: RequestView; templates: WeddingTemplateDefinition[]; onChanged: () => void }) {
  const toast = useToast();
  const [status, setStatus] = useState(item.status);
  const [note, setNote] = useState(item.adminNote ?? "");
  const [message, setMessage] = useState("");
  const [price, setPrice] = useState(item.quotedPrice ? String(item.quotedPrice) : "");
  const [templateId, setTemplateId] = useState(item.templateId ?? (item.kind === "website" ? CUSTOM_STARTER_ID : ""));
  const [busy, setBusy] = useState(false);

  async function send(url: string, method: string, body: object, done: string) {
    setBusy(true);
    try {
      await request(url, { method, body: JSON.stringify(body) });
      toast.success(done);
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    void send(`/api/admin/requests/${item.id}`, "PATCH", { status, adminNote: note.trim(), ...(message.trim() ? { message: message.trim() } : {}), ...(price ? { quotedPrice: Number(price) } : {}) }, "Request updated.");
  }

  const details = [["What it is about", item.description], ["Features", item.features], ["Style", item.style], ["Colours", item.colours], ["Anything else", item.extra]].filter(([, value]) => value);

  return (
    <li className="rounded-2xl border border-[#E8E1D4] bg-white p-5 text-sm">
      <h2 className="font-serif text-xl">{item.eventName}</h2>
      <p className="text-xs text-[#81796C]">{KIND_LABELS[item.kind]} · {item.eventType} · {STATUS_LABELS[item.status]} · {new Date(item.createdAt).toLocaleString()}</p>
      {item.account && <p className="mt-2">{item.account.name} · {item.account.email}{item.account.phone ? ` · ${item.account.phone}` : ""}</p>}
      <dl className="mt-3 space-y-2">
        {details.map(([label, value]) => <div key={label}><dt className="text-xs font-semibold text-[#A88739]">{label}</dt><dd className="whitespace-pre-line break-words">{value}</dd></div>)}
      </dl>
      {item.links.length > 0 && <p className="mt-2 break-all">{item.links.map((link) => <a className="mr-3 underline" href={link} key={link} rel="noreferrer noopener" target="_blank">{link}</a>)}</p>}
      {item.files.length > 0 && <p className="mt-2">{item.files.map((file, index) => <a className="mr-3 underline" href={`/api/admin/requests/${item.id}/files/${file}`} key={file} rel="noreferrer" target="_blank">File {index + 1}</a>)}</p>}
      {item.messages.length > 0 && <ul className="mt-3 space-y-1">{item.messages.map((entry, index) => <li className="rounded-lg bg-[#FBF8F1] px-3 py-2" key={index}><b className="text-xs">{entry.from === "admin" ? "You" : "User"}: </b>{entry.text}</li>)}</ul>}

      <form className="mt-4 grid gap-3 border-t border-[#F0EBE1] pt-4 sm:grid-cols-2" onSubmit={save}>
        <label>Status
          <select className={field} onChange={(event) => setStatus(event.target.value as RequestView["status"])} value={status}>
            {REQUEST_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}
          </select>
        </label>
        <label>Price ({item.currency}), needed to approve<input className={field} min={1} onChange={(event) => setPrice(event.target.value)} type="number" value={price} /></label>
        <label className="sm:col-span-2">Message to the user<textarea className={field} maxLength={1000} onChange={(event) => setMessage(event.target.value)} value={message} /></label>
        <label className="sm:col-span-2">Private note (only you see this)<textarea className={field} maxLength={1000} onChange={(event) => setNote(event.target.value)} value={note} /></label>
        <button className="rounded-full bg-[#302B22] px-5 py-2.5 text-white disabled:opacity-60 sm:justify-self-start" disabled={busy} type="submit">Save</button>
      </form>

      {item.status === "approved" && !item.assigned && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p>{item.kind === "template"
            ? "Create the template in the Template library (new, or a copy of a similar one), then choose it here. It becomes private to this user."
            : "Choose a starting design. The user pays, and after you approve the receipt you build the website in their workspace."}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <select aria-label="Design for this request" className={`${field} max-w-xs`} onChange={(event) => setTemplateId(event.target.value)} value={templateId}>
              <option value="">Choose a template</option>
              {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
            </select>
            <button className="rounded-full bg-emerald-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy || !templateId} onClick={() => void send(`/api/admin/requests/${item.id}/assign`, "POST", { templateId }, "Assigned. The user can now pay.")} type="button">Assign to user</button>
            <Link className="rounded-full border border-[#E6E0D4] bg-white px-4 py-2" href="/admin/templates">Template library</Link>
          </div>
        </div>
      )}
      {item.assigned && item.weddingId && <p className="mt-3"><Link className="underline" href={`/admin/weddings/${item.weddingId}`}>Open the user&apos;s website workspace</Link></p>}
    </li>
  );
}

"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Copy, Plus } from "lucide-react";
import PhotoCleanup from "@/components/admin/PhotoCleanup";
import { request } from "@/lib/api-client";
import type { WeddingInfo, WeddingTemplateDefinition } from "@/lib/types";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useStatusToasts, useToast } from "@/components/ui/Toast";
import { playChime } from "@/components/realtime/sound";
import { useLiveEvents, type LiveEvent } from "@/components/realtime/useLiveEvents";
import { paymentAlert, securityAlert } from "@/lib/realtime/messages";
import { CATEGORY_LABELS, eventHeadline, eventTypeName, isWedding } from "@/lib/wedding/events";

export default function WeddingSitesManager() {
  const router = useRouter();
  const confirm = useConfirm();
  const [weddings, setWeddings] = useState<WeddingInfo[]>([]);
  const [templates, setTemplates] = useState<WeddingTemplateDefinition[]>([]);
  const [groomName, setGroomName] = useState("");
  const [brideName, setBrideName] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [hostName, setHostName] = useState("");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [coupleLink, setCoupleLink] = useState<{ id: string; url: string } | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; typed: string } | null>(null);
  const [removing, setRemoving] = useState(false);
  const [pageCount, setPageCount] = useState(1);
  const [templateId, setTemplateId] = useState("classic-gold");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useStatusToasts(error, notice);
  const [pendingPayments, setPendingPayments] = useState(0);
  const toast = useToast();
  const loadPending = useCallback(() => {
    request<{ pendingCount: number }>("/api/admin/payments?status=pending").then((data) => setPendingPayments(data.pendingCount)).catch(() => undefined);
  }, []);
  useEffect(loadPending, [loadPending]);
  useLiveEvents({
    as: "admin",
    onEvent: (message: LiveEvent) => {
      const alarm = securityAlert(message);
      if (alarm) {
        toast.error(alarm, { label: "Open Security", href: "/admin/security" });
        playChime();
        return;
      }
      const text = paymentAlert(message);
      if (!text) return;
      toast.info(text, { label: "View Payment", href: `/admin/payments${typeof message.data.paymentId === "string" ? `?open=${encodeURIComponent(message.data.paymentId)}` : ""}` });
      playChime();
      loadPending();
    },
    poll: loadPending,
  });

  useEffect(() => {
    const controller = new AbortController();
    void request<{ templates: WeddingTemplateDefinition[] }>("/api/admin/templates", { signal: controller.signal }).then((templateData) => {
      setTemplates(templateData.templates);
      const wanted = new URLSearchParams(window.location.search).get("template") ?? sessionStorage.getItem("chosenTemplate");
      const chosen = templateData.templates.find((template) => template.id === wanted) ?? templateData.templates[0];
      if (chosen) setTemplateId(chosen.id);
    }).catch((loadError: unknown) => {
      if (loadError instanceof Error && loadError.name === "AbortError") return;
      setError(loadError instanceof Error ? loadError.message : "Unable to load templates.");
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void request<{ weddings: WeddingInfo[]; pageCount: number }>(`/api/admin/weddings?page=${page}`, { signal: controller.signal })
      .then((data) => {
        setWeddings(data.weddings);
        setPageCount(data.pageCount);
        setLoading(false);
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        setError(loadError instanceof Error ? loadError.message : "Unable to load invitation sites.");
        setLoading(false);
      });
    return () => controller.abort();
  }, [page, reload]);

  async function createWedding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { wedding } = await request<{ wedding: WeddingInfo }>("/api/admin/weddings", {
        method: "POST",
        // The event type comes from the template on the server; only the names that kind of event needs are sent.
        body: JSON.stringify(isWedding(chosenTemplate) ? { groomName, brideName, templateId } : { eventTitle, hostName, templateId }),
      });
      sessionStorage.removeItem("chosenTemplate");
      router.push(`/admin/weddings/${encodeURIComponent(wedding.id ?? "primary")}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create the site.");
    } finally {
      setSaving(false);
    }
  }

  const chosenTemplate = templates.find((template) => template.id === templateId);

  async function signOut() {
    try {
      await request("/api/auth/logout", { method: "POST" });
      router.replace("/admin/login");
      router.refresh();
    } catch {
      setError("Unable to sign out. Please try again.");
    }
  }

  async function showOnHome(id: string) {
    setError("");
    try {
      await request(`/api/admin/weddings/${encodeURIComponent(id)}/home`, { method: "POST" });
      setWeddings((current) => current.map((wedding) => ({ ...wedding, showOnHome: wedding.id === id })));
      setNotice("The home page now shows this couple.");
    } catch (homeError) {
      setError(homeError instanceof Error ? homeError.message : "Unable to set the home page.");
    }
  }

  async function setSiteStatus(wedding: WeddingInfo, status: "suspended" | "active") {
    if (status === "suspended" && !await confirm({ title: "Suspend this site?", message: `${eventHeadline(wedding)}: the site and guest invitations will be hidden, and its owner cannot edit it, until you reactivate it.`, confirmLabel: "Suspend", tone: "danger" })) return;
    setError("");
    try {
      await request(`/api/admin/weddings/${encodeURIComponent(wedding.id!)}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      setWeddings((current) => current.map((item) => (item.id === wedding.id ? { ...item, accessStatus: status } : item)));
      setNotice(status === "suspended" ? "The site is suspended." : "The site is live again.");
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Unable to change the site.");
    }
  }

  async function deleteWedding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deleting) return;
    setRemoving(true);
    setError("");
    setNotice("");
    try {
      await request(`/api/admin/weddings/${encodeURIComponent(deleting.id)}`, { method: "DELETE", body: JSON.stringify({ confirm: deleting.typed }) });
      setDeleting(null);
      setNotice("Invitation site deleted.");
      // Deleting the only card on a later page steps back one page.
      if (weddings.length === 1 && page > 1) setPage(page - 1);
      else setReload((current) => current + 1);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete the site.");
    } finally {
      setRemoving(false);
    }
  }

  async function makeCoupleLink(id: string) {
    if (!(await confirm({ title: "Create a guest-list link?", message: "This makes a private link for the couple. Any earlier couple link stops working.", confirmLabel: "Create link", tone: "danger" }))) return;
    setError("");
    try {
      const { url } = await request<{ url: string }>(`/api/admin/weddings/${encodeURIComponent(id)}/couple-link`, { method: "POST" });
      setCoupleLink({ id, url });
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "Unable to create the couple link.");
    }
  }

  async function stopCoupleAccess(id: string) {
    setError("");
    try {
      await request(`/api/admin/weddings/${encodeURIComponent(id)}/couple-link`, { method: "DELETE" });
      setCoupleLink(null);
      setNotice("The couple’s link no longer works.");
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "Unable to switch the link off.");
    }
  }

  async function copyPreview(id: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/templates/${encodeURIComponent(id)}`);
      setNotice("Template preview link copied.");
    } catch {
      setError("Could not copy the preview link. Open and copy it manually.");
    }
  }

  async function copySite(slug: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/weddings/${encodeURIComponent(slug)}`);
      setNotice("Invitation site link copied.");
    } catch {
      setError("Could not copy the site link. Open and copy it manually.");
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F4EE] text-[#29251F]">
      <header className="border-b border-[#E8E1D4] bg-[#FCFBF8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div>
            <p className="font-serif text-xl">Invitation sites</p>
            <p className="text-xs text-[#81796C]">Weddings and other events, each managed separately</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="relative rounded-full border border-[#E6E0D4] px-4 py-2 text-sm hover:bg-white" href="/admin/payments">
              Payments
              {pendingPayments > 0 && <span aria-label={`${pendingPayments} waiting`} className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-red-600 px-1.5 text-center text-xs leading-5 text-white">{pendingPayments}</span>}
            </Link>
            <Link className="rounded-full border border-[#E6E0D4] px-4 py-2 text-sm hover:bg-white" href="/admin/security">
              Security
            </Link>
            <Link className="rounded-full border border-[#E6E0D4] px-4 py-2 text-sm hover:bg-white" href="/admin/templates">
              Template library
            </Link>
            <button className="rounded-full border border-[#E6E0D4] px-4 py-2 text-sm hover:bg-white" onClick={() => void signOut()} type="button">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div>
          <h1 className="font-serif text-3xl sm:text-4xl">Client invitation sites</h1>
          <p className="mt-2 text-sm text-[#70695D]">Create one workspace per wedding couple or event organizer, then send them template previews to choose from.</p>
        </div>


        <section className="rounded-2xl border border-[#E8E1D4] bg-white p-5 sm:p-7">
          <h2 className="font-serif text-2xl">Start an invitation site</h2>
          <p className="mt-1 text-sm text-[#81796C]">Choose the starting template first: a wedding needs the couple’s names, any other event its title and host. Add the rest afterward.</p>
          <form className="mt-5 grid gap-4 md:grid-cols-3" onSubmit={createWedding}>
            <label className="text-sm font-medium">
              Starting template
              <select className="mt-2 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 font-normal" onChange={(event) => setTemplateId(event.target.value)} value={templateId}>
                {templates.map((template) => <option key={template.id} value={template.id}>{template.name} ({CATEGORY_LABELS[template.category ?? "wedding"]} · {eventTypeName(template)})</option>)}
              </select>
            </label>
            {isWedding(chosenTemplate) ? (
              <>
                <label className="text-sm font-medium">
                  Groom’s name
                  <input className="mt-2 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" maxLength={100} onChange={(event) => setGroomName(event.target.value)} required value={groomName} />
                </label>
                <label className="text-sm font-medium">
                  Bride’s name
                  <input className="mt-2 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" maxLength={100} onChange={(event) => setBrideName(event.target.value)} required value={brideName} />
                </label>
              </>
            ) : (
              <>
                <label className="text-sm font-medium">
                  Event title
                  <input className="mt-2 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" maxLength={150} onChange={(event) => setEventTitle(event.target.value)} placeholder="e.g. Nadeesha's Birthday Celebration" required value={eventTitle} />
                </label>
                <label className="text-sm font-medium">
                  Host or organization
                  <input className="mt-2 w-full rounded-xl border border-[#E6E0D4] px-4 py-3 font-normal" maxLength={150} onChange={(event) => setHostName(event.target.value)} required value={hostName} />
                </label>
              </>
            )}
            <button className="inline-flex items-center justify-center gap-2 rounded-full bg-[#302B22] px-5 py-3 text-sm font-medium text-white hover:bg-[#514631] disabled:opacity-60 md:col-span-3 md:justify-self-end" disabled={saving || templates.length === 0} type="submit">
              <Plus size={16} aria-hidden="true" />
              {saving ? "Creating..." : isWedding(chosenTemplate) ? "Create wedding workspace" : "Create event workspace"}
            </button>
          </form>
        </section>

        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl">Existing invitation sites</h2>
              <p className="mt-1 text-sm text-[#81796C]">Each wedding has its own public page, content, and invitation list.</p>
            </div>
          </div>
          {loading ? <p className="rounded-xl bg-white p-8 text-center text-sm text-[#81796C]">Loading invitation sites...</p> : weddings.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#D8CFBF] bg-white p-8 text-center text-sm text-[#81796C]">No invitation sites have been created yet.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {weddings.map((wedding) => (
                <article className="rounded-2xl border border-[#E8E1D4] bg-white p-5" key={wedding.id}>
                  <p className="font-serif text-xl">{eventHeadline(wedding)}</p>
                  <p className="text-xs uppercase tracking-[0.2em] text-[#A88739]">{eventTypeName(wedding)}</p>
                  <p className="mt-1 text-sm text-[#81796C]">
                    {templates.find((template) => template.id === wedding.templateId)?.name ?? "Template unavailable"}
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2.5 py-0.5 ${wedding.accessStatus === "active" ? "bg-emerald-50 text-emerald-700" : wedding.accessStatus === "suspended" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`} data-testid="site-status">
                      {{ active: "Live", suspended: "Suspended", draft: "Not paid yet", payment_pending: "Payment waiting" }[wedding.accessStatus ?? "active"] ?? wedding.accessStatus}
                    </span>
                    {wedding.ownedByCouple && <span className="text-[#81796C]">{isWedding(wedding) ? "Couple account" : "Organizer account"}</span>}
                    {wedding.accessStatus === "active" && <button className="text-red-700 underline" onClick={() => void setSiteStatus(wedding, "suspended")} type="button">Suspend site</button>}
                    {wedding.accessStatus === "suspended" && <button className="text-emerald-700 underline" onClick={() => void setSiteStatus(wedding, "active")} type="button">Reactivate site</button>}
                  </p>
                  <p className="mt-3 text-xs text-[#81796C]">Open the site to preview it, or copy its link to share.</p>
                  {wedding.showOnHome
                    ? <p className="mt-2 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700">Shown on the home page</p>
                    : <button className="mt-2 block text-xs underline" onClick={() => void showOnHome(wedding.id!)} type="button">Show on home page</button>}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link className="inline-flex items-center gap-1 rounded-full bg-[#302B22] px-4 py-2 text-xs text-white" href={`/admin/weddings/${encodeURIComponent(wedding.id ?? "primary")}`}>
                      Edit wedding <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                    {wedding.slug && (
                      <>
                        <a className="rounded-full border border-[#E6E0D4] px-4 py-2 text-xs" href={`/weddings/${encodeURIComponent(wedding.slug)}`} rel="noreferrer" target="_blank">Open site</a>
                        <button className="inline-flex items-center gap-1 rounded-full border border-[#E6E0D4] px-3 py-2 text-xs" onClick={() => void copySite(wedding.slug!)} type="button">
                          <Copy size={13} aria-hidden="true" /> Copy link
                        </button>
                      </>
                    )}
                  </div>
                  <button className="mt-4 block text-xs underline" onClick={() => void makeCoupleLink(wedding.id!)} type="button">Couple’s guest-list link</button>
                  {coupleLink?.id === wedding.id && (
                    <div className="mt-2 rounded-xl border border-[#D9C99E] bg-[#FBF8EF] p-3 text-xs">
                      <p>Send this only to the couple. It is shown once.</p>
                      <input aria-label="Couple guest-list link" className="mt-2 w-full rounded-lg border border-[#E6E0D4] bg-white px-3 py-2" onFocus={(event) => event.currentTarget.select()} readOnly value={coupleLink!.url} />
                      <div className="mt-2 flex flex-wrap gap-3">
                        <a className="rounded-full bg-[#1F7A4D] px-4 py-2 text-white" href={`https://wa.me/?text=${encodeURIComponent(`Add your guests and send their invitations here (keep this private): ${coupleLink!.url}`)}`} rel="noreferrer" target="_blank">Send on WhatsApp</a>
                        <button className="underline" onClick={() => void stopCoupleAccess(wedding.id!)} type="button">Switch off</button>
                      </div>
                    </div>
                  )}
                  {deleting && deleting.id === wedding.id ? (
                    <form className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3" onSubmit={deleteWedding}>
                      <p className="text-xs text-red-800">This permanently deletes the site, its guests, their private links and wishes. It cannot be undone.</p>
                      <label className="mt-2 block text-xs font-medium">
                        Type <strong>{eventHeadline(wedding)}</strong> to confirm
                        <input autoFocus className="mt-1 w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-normal" onChange={(event) => setDeleting({ id: wedding.id!, typed: event.target.value })} value={deleting.typed} />
                      </label>
                      <div className="mt-2 flex gap-2">
                        <button className="rounded-full bg-red-700 px-4 py-2 text-xs text-white disabled:opacity-40" disabled={removing || deleting.typed.trim().toLowerCase() !== eventHeadline(wedding).toLowerCase()} type="submit">{removing ? "Deleting..." : "Delete permanently"}</button>
                        <button className="rounded-full border border-[#E6E0D4] bg-white px-4 py-2 text-xs" onClick={() => setDeleting(null)} type="button">Cancel</button>
                      </div>
                    </form>
                  ) : (
                    <button className="mt-4 text-xs text-red-700 underline" onClick={() => setDeleting({ id: wedding.id!, typed: "" })} type="button">Delete site</button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {pageCount > 1 && (
          <nav aria-label="Invitation site pages" className="flex items-center justify-center gap-3 text-sm">
            <button className="rounded-full border border-[#E6E0D4] bg-white px-4 py-2 disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)} type="button">Previous</button>
            <span>Page {page} of {pageCount}</span>
            <button className="rounded-full border border-[#E6E0D4] bg-white px-4 py-2 disabled:opacity-40" disabled={page >= pageCount} onClick={() => setPage(page + 1)} type="button">Next</button>
          </nav>
        )}

        <PhotoCleanup />

        <section className="rounded-2xl border border-[#E8E1D4] bg-white p-5 sm:p-7">
          <div className="mb-4">
            <h2 className="font-serif text-2xl">Template previews to share</h2>
            <p className="mt-1 text-sm text-[#81796C]">Send these sample pages to a couple before assigning a template.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {templates.map((template) => (
              <article className="rounded-xl border border-[#EEE9E0] bg-[#FCFBF8] p-4" key={template.id}>
                <p className="font-medium">{template.name}</p>
                <p className="mt-1 min-h-10 text-xs text-[#81796C]">{template.description}</p>
                <div className="mt-4 flex gap-2">
                  <Link className="rounded-full border border-[#E6E0D4] px-3 py-2 text-xs" href={`/templates/${encodeURIComponent(template.id)}`} target="_blank">Preview</Link>
                  <button className="inline-flex items-center gap-1 rounded-full border border-[#E6E0D4] px-3 py-2 text-xs" onClick={() => void copyPreview(template.id)} type="button">
                    <Copy size={13} aria-hidden="true" /> Copy link
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

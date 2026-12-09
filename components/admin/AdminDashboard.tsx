"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Copy, Heart, LayoutTemplate, LogOut, MessageCircle, Plus, Settings2, ShieldCheck, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import GuestEditor from "@/components/admin/GuestEditor";
import GuestImport from "@/components/admin/GuestImport";
import GuestList from "@/components/admin/GuestList";
import SendInvitations from "@/components/guests/SendInvitations";
import { guestName, type Guest, type GuestFormValues, type GuestStats } from "@/components/admin/guest-types";
import { request } from "@/lib/api-client";
import { DEFAULT_WEDDING_CONTENT } from "@/lib/wedding/default-content";
import type { WeddingInfo, WeddingTemplateDefinition } from "@/lib/types";
import { internationalNumber, whatsAppUrl } from "@/lib/guests/share";
import { useConfirm } from "@/components/ui/ConfirmDialog";

const WeddingDetailsForm = dynamic(() => import("@/components/admin/WeddingDetailsForm"), {
  loading: () => <p className="rounded-xl bg-white p-8 text-center text-sm text-[#81796C]">Loading editor...</p>,
});

type Wedding = WeddingInfo;

const emptyWedding: Wedding = {
  groomName: "",
  brideName: "",
  weddingDate: "",
  weddingTime: "",
  venueName: "",
  venueAddress: "",
  googleMapsUrl: "",
  dressCode: "",
  weddingDescription: "",
  content: DEFAULT_WEDDING_CONTENT,
  templateId: "classic-gold",
};

export default function AdminDashboard({
  admin,
  weddingId,
}: {
  admin: { name: string; email: string };
  weddingId: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [section, setSection] = useState<"guests" | "wedding">("guests");
  const [guests, setGuests] = useState<Guest[]>([]);
  const [guestTotal, setGuestTotal] = useState(0);
  const [wedding, setWedding] = useState<Wedding>(emptyWedding);
  const [templates, setTemplates] = useState<WeddingTemplateDefinition[]>([]);
  const [hasWedding, setHasWedding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingWedding, setSavingWedding] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [page, setPage] = useState(1);
  const [guestEditorOpen, setGuestEditorOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<Guest | null>(null);
  const [invitationUrl, setInvitationUrl] = useState("");
  const [sharePhone, setSharePhone] = useState("");
  const [filterRsvp, setFilterRsvp] = useState("");
  const [stats, setStats] = useState<GuestStats>({ invited: 0, attending: 0, declined: 0, pending: 0 });
  const [canWhatsApp, setCanWhatsApp] = useState(false);
  const [sending, setSending] = useState(false);
  const limit = 20;
  const [search, setSearch] = useState("");
  const guestRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(query.trim()), 350);
    return () => window.clearTimeout(timeout);
  }, [query]);

  const guestQuery = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit), weddingId });
    if (search) params.set("search", search);
    if (filterType) params.set("guestType", filterType);
    if (filterStatus) params.set("invitationStatus", filterStatus);
    if (filterRsvp) params.set("rsvpStatus", filterRsvp);
    return params.toString();
  }, [filterRsvp, filterStatus, filterType, page, search, weddingId]);

  const loadGuests = useCallback(async () => {
    // Only the newest request may update the list.
    guestRequest.current?.abort();
    const controller = new AbortController();
    guestRequest.current = controller;
    const data = await request<{ guests: Guest[]; total: number; stats: GuestStats; whatsAppEnabled: boolean }>(
      `/api/admin/guests?${guestQuery}`,
      { signal: controller.signal },
    );
    // The last guest of a page was removed: step back a page.
    if (!data.guests.length && data.total && page > 1) setPage(page - 1);
    setGuests(data.guests);
    setGuestTotal(data.total);
    setStats(data.stats);
    setCanWhatsApp(data.whatsAppEnabled);
  }, [guestQuery, page]);

  const loadWedding = useCallback(async () => {
    const data = await request<{ wedding: Wedding | null }>(
      `/api/admin/weddings/${encodeURIComponent(weddingId)}`,
    );
    setWedding(data.wedding || emptyWedding);
    setHasWedding(Boolean(data.wedding));
  }, [weddingId]);

  const loadTemplates = useCallback(async () => {
    const data = await request<{ templates: WeddingTemplateDefinition[] }>("/api/admin/templates");
    setTemplates(data.templates);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      await Promise.all([loadWedding(), loadTemplates()]);
      setError("");
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Unable to load dashboard.";
      setError(message);
      if (message === "Authentication required.") router.replace("/admin/login");
    }
  }, [loadTemplates, loadWedding, router]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [loadDashboard]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      loadGuests()
        .catch((loadError: unknown) => {
          if (loadError instanceof Error && loadError.name === "AbortError") return;
          setError(loadError instanceof Error ? loadError.message : "Unable to load guests.");
        })
        .finally(() => setLoading(false));
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [loadGuests]);

  async function handleLogout() {
    try {
      await request<null>("/api/auth/logout", { method: "POST" });
      router.replace("/admin/login");
      router.refresh();
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Unable to sign out.");
    }
  }

  function startCreateGuest() {
    setEditingGuest(null);
    setInvitationUrl("");
    setGuestEditorOpen(true);
  }

  function startEditGuest(guest: Guest) {
    setEditingGuest(guest);
    setInvitationUrl("");
    setGuestEditorOpen(true);
  }

  async function saveGuest(values: GuestFormValues) {
    setError("");
    setNotice("");
    const payload: Record<string, string> = {
      weddingId,
      guestType: values.guestType,
      primaryGuestName: values.primaryGuestName.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
    };
    if (values.guestType === "couple") {
      payload.secondaryGuestName = values.secondaryGuestName.trim();
    }
    if (values.guestType === "family") {
      payload.familyName = values.familyName.trim();
    }

    try {
      if (editingGuest) {
        await request<{ guest: Guest }>(`/api/admin/guests/${editingGuest.id}?weddingId=${encodeURIComponent(weddingId)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setGuestEditorOpen(false);
        setNotice("Guest details updated.");
      } else {
        const created = await request<{ guest: Guest; invitationUrl: string; email?: string }>(
          "/api/admin/guests",
          { method: "POST", body: JSON.stringify(payload) },
        );
        setInvitationUrl(created.invitationUrl);
        setSharePhone(values.phone);
        setGuestEditorOpen(false);
        const { email } = created;
        setNotice("Guest added. Copy this invitation link now; it cannot be retrieved later." + (email === "sent" ? " The invitation was emailed too." : email === "failed" ? " The email could not be sent, so share the link yourself." : ""));
      }
      await loadGuests();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save guest.");
      throw saveError;
    }
  }

  async function changeInvitationStatus(guest: Guest) {
    const action = guest.invitationStatus === "active" ? "revoke" : "reactivate";
    setError("");
    setNotice("");
    try {
      await request<{ guest: Guest }>(`/api/admin/guests/${guest.id}/${action}?weddingId=${encodeURIComponent(weddingId)}`, {
        method: "POST",
      });
      setNotice(`Invitation ${action === "revoke" ? "revoked" : "reactivated"}.`);
      await loadGuests();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to update invitation.");
    }
  }

  async function deleteGuest(guest: Guest) {
    if (!(await confirm({ title: "Delete this invitation?", message: `The invitation for ${guestName(guest)} will be deleted for good.`, confirmLabel: "Delete", tone: "danger" }))) return;
    setError("");
    setNotice("");
    try {
      await request<null>(`/api/admin/guests/${guest.id}?weddingId=${encodeURIComponent(weddingId)}`, { method: "DELETE" });
      setNotice("Guest and invitation deleted.");
      await loadGuests();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete guest.");
    }
  }

  async function createNewLink(guest: Guest) {
    if (!(await confirm({ title: "Make a new link?", message: `${guestName(guest)} gets a new link. The old link will stop working.`, confirmLabel: "Make new link", tone: "danger" }))) return;
    setError("");
    setNotice("");
    try {
      const data = await request<{ invitationUrl: string; email?: string }>(
        `/api/admin/guests/${guest.id}/new-link?weddingId=${encodeURIComponent(weddingId)}`,
        { method: "POST" },
      );
      setInvitationUrl(data.invitationUrl);
      setSharePhone(guest.phone ?? "");
      const { email } = data;
      setNotice("New link created. Copy or send it now." + (email === "sent" ? " The invitation was emailed too." : email === "failed" ? " The email could not be sent, so share the link yourself." : ""));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "Unable to create a new link.");
    }
  }

  async function sendAutomatically() {
    setError("");
    setNotice("");
    setSending(true);
    try {
      await request<null>(`/api/admin/guests/whatsapp?weddingId=${encodeURIComponent(weddingId)}`, { method: "POST", body: JSON.stringify({ link: invitationUrl }) });
      setNotice("WhatsApp accepted the message.");
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Unable to send on WhatsApp.");
    } finally {
      setSending(false);
    }
  }

  async function saveWedding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingWedding(true);
    setError("");
    setNotice("");
    try {
      await request<{ wedding: Wedding }>(`/api/admin/weddings/${encodeURIComponent(weddingId)}`, {
        method: "PUT",
        body: JSON.stringify(wedding),
      });
      setHasWedding(true);
      setNotice("Wedding details saved.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save wedding details.");
    } finally {
      setSavingWedding(false);
    }
  }

  async function copyInvitation() {
    try {
      await navigator.clipboard.writeText(invitationUrl);
      setNotice("Invitation link copied to clipboard.");
    } catch {
      setError("Could not copy the link. Select and copy it manually.");
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F4EE] text-[#29251F]">
      <header className="border-b border-[#E8E1D4] bg-[#FCFBF8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F2EBD9] text-[#9A7934]">
              <Heart size={19} aria-hidden="true" />
            </span>
            <span>
              <span className="block font-serif text-lg leading-tight">Wedding dashboard</span>
              <span className="text-xs text-[#81796C]">Private admin area</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] px-3 py-2 text-sm transition hover:bg-white"
              href="/admin/weddings"
            >
              Wedding sites
            </Link>
            <Link
              className="hidden items-center gap-2 rounded-full border border-[#E6E0D4] px-3 py-2 text-sm transition hover:bg-white sm:inline-flex"
              href="/admin/templates"
            >
              <LayoutTemplate size={16} aria-hidden="true" />
              Templates
            </Link>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">{admin.name}</p>
              <p className="text-xs text-[#81796C]">{admin.email}</p>
            </div>
            <button
              className="inline-flex items-center gap-2 rounded-full border border-[#E6E0D4] px-3 py-2 text-sm transition hover:bg-white"
              onClick={handleLogout}
              type="button"
            >
              <LogOut size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#A88739]">
              <ShieldCheck className="mr-1 inline" size={15} aria-hidden="true" />
              Admin only
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl">Welcome, {admin.name}</h1>
            <p className="mt-2 text-sm text-[#70695D]">
              Manage guest invitations and the wedding information shown on your site.
            </p>
          </div>
          {section === "guests" && (
            <button
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#302B22] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#514631]"
              onClick={startCreateGuest}
              type="button"
            >
              <Plus size={17} aria-hidden="true" />
              Add guest
            </button>
          )}
        </div>

        <nav className="mb-7 flex gap-2 border-b border-[#E2DBCE]" aria-label="Dashboard sections">
          <button
            aria-current={section === "guests" ? "page" : undefined}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${
              section === "guests"
                ? "border-[#A88739] text-[#755B22]"
                : "border-transparent text-[#70695D] hover:text-[#29251F]"
            }`}
            onClick={() => setSection("guests")}
            type="button"
          >
            <Users size={17} aria-hidden="true" />
            Guest list
          </button>
          <button
            aria-current={section === "wedding" ? "page" : undefined}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${
              section === "wedding"
                ? "border-[#A88739] text-[#755B22]"
                : "border-transparent text-[#70695D] hover:text-[#29251F]"
            }`}
            onClick={() => setSection("wedding")}
            type="button"
          >
            <Settings2 size={17} aria-hidden="true" />
            Wedding details
          </button>
        </nav>

        {error && (
          <div className="mb-5 flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
            <span>{error}</span>
            <button aria-label="Dismiss error" onClick={() => setError("")} type="button">
              <X size={17} />
            </button>
          </div>
        )}
        {notice && (
          <div className="mb-5 flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
            <span>{notice}</span>
            <button aria-label="Dismiss notice" onClick={() => setNotice("")} type="button">
              <X size={17} />
            </button>
          </div>
        )}
        {invitationUrl && (
          <div className="mb-5 rounded-2xl border border-[#D9C99E] bg-[#FBF8EF] p-4 sm:p-5">
            <p className="mb-2 text-sm font-semibold">Invitation link — copy and save this now</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                aria-label="New invitation link"
                className="min-w-0 flex-1 rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm"
                onFocus={(event) => event.currentTarget.select()}
                readOnly
                value={invitationUrl}
              />
              <button
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#302B22] px-4 py-2 text-sm text-white"
                onClick={copyInvitation}
                type="button"
              >
                <Copy size={15} aria-hidden="true" />
                Copy link
              </button>
              <a
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1F7A4D] px-4 py-2 text-sm text-white"
                href={whatsAppUrl(sharePhone, wedding, invitationUrl)}
                rel="noreferrer"
                target="_blank"
              >
                <MessageCircle size={15} aria-hidden="true" />
                WhatsApp
              </a>
              {canWhatsApp && internationalNumber(sharePhone) && (
                <button className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#1F7A4D] bg-white px-4 py-2 text-sm text-[#1F7A4D] disabled:opacity-60" disabled={sending} onClick={() => void sendAutomatically()} type="button">
                  {sending ? "Sending..." : "Send automatically"}
                </button>
              )}
            </div>
          </div>
        )}

        {section === "guests" && <GuestImport onImported={loadGuests} wedding={wedding} weddingId={weddingId} />}

        {section === "guests" && (
          <div className="mb-5">
            <SendInvitations onSent={() => void loadGuests()} url={`/api/admin/guests/send?weddingId=${encodeURIComponent(weddingId)}`} />
          </div>
        )}

        {section === "guests" ? (
          <GuestList
            filterStatus={filterStatus}
            filterType={filterType}
            guests={guests}
            guestTotal={guestTotal}
            limit={limit}
            loading={loading}
            onDelete={deleteGuest}
            onNewLink={createNewLink}
            stats={stats}
            filterRsvp={filterRsvp}
            setFilterRsvp={setFilterRsvp}
            weddingId={weddingId}
            onEdit={startEditGuest}
            onToggleStatus={changeInvitationStatus}
            page={page}
            query={query}
            setFilterStatus={setFilterStatus}
            setFilterType={setFilterType}
            setPage={setPage}
            setQuery={setQuery}
          />
        ) : (
          <WeddingDetailsForm
            hasWedding={hasWedding}
            onSubmit={saveWedding}
            saving={savingWedding}
            setWedding={setWedding}
            templates={templates}
            wedding={wedding}
          />
        )}
      </div>

      {guestEditorOpen && (
        <GuestEditor
          guest={editingGuest}
          onClose={() => setGuestEditorOpen(false)}
          onSave={saveGuest}
        />
      )}
    </main>
  );
}

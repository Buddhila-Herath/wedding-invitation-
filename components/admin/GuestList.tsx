import { Check, ChevronLeft, ChevronRight, Clock, Download, Link2, Search, Trash2, Users, X } from "lucide-react";
import { formatType, guestName, type Guest, type GuestStats } from "@/components/admin/guest-types";

type Props = {
  guests: Guest[];
  guestTotal: number;
  loading: boolean;
  page: number;
  limit: number;
  query: string;
  filterType: string;
  filterStatus: string;
  setPage: (value: number | ((current: number) => number)) => void;
  setQuery: (value: string) => void;
  setFilterType: (value: string) => void;
  setFilterStatus: (value: string) => void;
  onEdit: (guest: Guest) => void;
  onToggleStatus: (guest: Guest) => Promise<void>;
  onDelete: (guest: Guest) => Promise<void>;
  onNewLink: (guest: Guest) => Promise<void>;
  stats: GuestStats;
  filterRsvp: string;
  setFilterRsvp: (value: string) => void;
  weddingId: string;
};

export default function GuestList({
  guests, guestTotal, loading, page, limit, query, filterType, filterStatus,
  setPage, setQuery, setFilterType, setFilterStatus, onEdit, onToggleStatus, onDelete,
  onNewLink, stats, filterRsvp, setFilterRsvp, weddingId,
}: Props) {
  const pageCount = Math.max(1, Math.ceil(guestTotal / limit));

  return (
    <>
            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryCard icon={<Users size={18} />} label="Active invitations" value={stats.invited} />
              <SummaryCard icon={<Check size={18} />} label="People attending" value={stats.attending} />
              <SummaryCard icon={<X size={18} />} label="Declined" value={stats.declined} />
              <SummaryCard icon={<Clock size={18} />} label="Awaiting reply" value={stats.pending} />
            </div>

            <section className="overflow-hidden rounded-2xl border border-[#E8E1D4] bg-white">
              <div className="flex flex-col gap-3 border-b border-[#EEE9E0] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <h2 className="font-serif text-xl">Guest invitations</h2>
                  <p className="mt-1 text-xs text-[#6F675B]">
                    Links are shown once. Use “New link” to share again; the old link then stops working.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <label className="relative">
                    <span className="sr-only">Search guests</span>
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#928A7D]" size={16} aria-hidden="true" />
                    <input
                      className="w-full rounded-lg border border-[#E6E0D4] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#A88739] sm:w-48"
                      onChange={(event) => { setPage(1); setQuery(event.target.value); }}
                      placeholder="Search names"
                      value={query}
                    />
                  </label>
                  <label>
                    <span className="sr-only">Filter by guest type</span>
                    <select
                      className="w-full rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm sm:w-auto"
                      onChange={(event) => { setPage(1); setFilterType(event.target.value); }}
                      value={filterType}
                    >
                      <option value="">All types</option>
                      <option value="individual">Individual</option>
                      <option value="couple">Couple</option>
                      <option value="family">Family</option>
                    </select>
                  </label>
                  <label>
                    <span className="sr-only">Filter by reply</span>
                    <select
                      className="w-full rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm sm:w-auto"
                      onChange={(event) => { setPage(1); setFilterRsvp(event.target.value); }}
                      value={filterRsvp}
                    >
                      <option value="">All replies</option>
                      <option value="accepted">Attending</option>
                      <option value="declined">Declined</option>
                      <option value="pending">Awaiting reply</option>
                    </select>
                  </label>
                  <a
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#E6E0D4] px-3 py-2 text-sm hover:bg-[#F7F4EE]"
                    download
                    href={`/api/admin/guests/export?weddingId=${encodeURIComponent(weddingId)}`}
                  >
                    <Download size={14} aria-hidden="true" /> Export
                  </a>
                  <label>
                    <span className="sr-only">Filter by invitation status</span>
                    <select
                      className="w-full rounded-lg border border-[#E6E0D4] bg-white px-3 py-2 text-sm sm:w-auto"
                      onChange={(event) => { setPage(1); setFilterStatus(event.target.value); }}
                      value={filterStatus}
                    >
                      <option value="">All invitations</option>
                      <option value="active">Active</option>
                      <option value="revoked">Revoked</option>
                    </select>
                  </label>
                </div>
              </div>

              {loading ? (
                <div className="p-10 text-center text-sm text-[#6F675B]">Loading guests...</div>
              ) : guests.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <Users className="mx-auto mb-3 text-[#B6AA92]" size={30} aria-hidden="true" />
                  <p className="font-medium">No guests found</p>
                  <p className="mt-1 text-sm text-[#6F675B]">Add a guest or change your search filters.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm max-lg:block lg:min-w-[760px]">
                    <thead className="max-lg:hidden bg-[#FCFBF8] text-xs uppercase tracking-wide text-[#6F675B]">
                      <tr>
                        <th className="px-5 py-3 font-medium">Guest</th>
                        <th className="px-5 py-3 font-medium">Type</th>
                        <th className="px-5 py-3 font-medium">Contact</th>
                        <th className="px-5 py-3 font-medium">Invitation</th>
                        <th className="px-5 py-3 font-medium">Reply</th>
                        <th className="px-5 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0ECE4] max-lg:block">
                      {guests.map((guest) => (
                        <tr key={guest.id} className="hover:bg-[#FDFCF9] max-lg:flex max-lg:flex-wrap max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-2 max-lg:p-4">
                          <td className="px-5 py-4 font-medium max-lg:w-full max-lg:p-0 max-lg:text-base">{guestName(guest)}</td>
                          <td className="px-5 py-4 text-[#70695D] max-lg:p-0">{formatType(guest.guestType)}</td>
                          <td className="px-5 py-4 text-[#70695D] max-lg:p-0">
                            <span className="block">{guest.email || "—"}</span>
                            {guest.phone && <span className="mt-1 block text-xs">{guest.phone}</span>}
                            {guest.emailStatus && <span className={`mt-1 block text-xs ${guest.emailStatus === "sent" ? "text-emerald-700" : "text-red-700"}`}>{guest.emailStatus === "sent" ? "Emailed" : "Email failed"}</span>}
                            {guest.whatsAppStatus && <span className={`mt-1 block text-xs ${guest.whatsAppStatus === "sent" ? "text-emerald-700" : guest.whatsAppStatus === "queued" ? "text-amber-700" : "text-red-700"}`}>{guest.whatsAppStatus === "sent" ? "WhatsApp sent" : guest.whatsAppStatus === "queued" ? "WhatsApp queued" : "WhatsApp failed"}</span>}
                          </td>
                          <td className="px-5 py-4 max-lg:p-0">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                              guest.invitationStatus === "active"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-[#F3F0EA] text-[#756E62]"
                            }`}>
                              {guest.invitationStatus === "active" ? "Active" : "Revoked"}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-[#70695D] max-lg:p-0">
                            <span className="block">
                              {guest.rsvpStatus === "accepted" ? `Attending (${guest.rsvpCount})` : guest.rsvpStatus === "declined" ? "Declined" : "Awaiting"}
                            </span>
                            {guest.invitationStatus === "active" && <span className="mt-1 block text-xs">{guest.viewCount ? `Opened${guest.viewCount > 1 ? ` ${guest.viewCount}×` : ""}` : "Not opened yet"}</span>}
                            {guest.rsvpMessage && <span className="mt-1 block max-w-56 text-xs italic">“{guest.rsvpMessage}”</span>}
                          </td>
                          <td className="px-5 py-4 max-lg:w-full max-lg:p-0">
                            <div className="flex flex-wrap justify-end gap-2 max-lg:justify-start max-lg:[&>button]:min-h-10">
                              <button
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#E6E0D4] px-3 py-1.5 text-xs hover:bg-[#F7F4EE]"
                                onClick={() => void onNewLink(guest)}
                                type="button"
                              >
                                <Link2 size={13} aria-hidden="true" /> New link
                              </button>
                              <button
                                className="rounded-lg border border-[#E6E0D4] px-3 py-1.5 text-xs hover:bg-[#F7F4EE]"
                                onClick={() => onEdit(guest)}
                                type="button"
                              >
                                Edit
                              </button>
                              <button
                                className="rounded-lg border border-[#E6E0D4] px-3 py-1.5 text-xs hover:bg-[#F7F4EE]"
                                onClick={() => void onToggleStatus(guest)}
                                type="button"
                              >
                                {guest.invitationStatus === "active" ? "Revoke" : "Reactivate"}
                              </button>
                              <button
                                aria-label={`Delete ${guestName(guest)}`}
                                className="rounded-lg border border-red-100 p-1.5 text-red-700 hover:bg-red-50"
                                onClick={() => void onDelete(guest)}
                                type="button"
                              >
                                <Trash2 size={15} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-[#EEE9E0] px-4 py-3 text-xs text-[#6F675B] sm:px-5">
                <span>
                  {guestTotal ? `${(page - 1) * limit + 1}–${Math.min(page * limit, guestTotal)} of ${guestTotal}` : "0 guests"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    aria-label="Previous page"
                    className="rounded-md border border-[#E6E0D4] p-1.5 disabled:opacity-40"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((current) => current - 1)}
                    type="button"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span>{page} / {pageCount}</span>
                  <button
                    aria-label="Next page"
                    className="rounded-md border border-[#E6E0D4] p-1.5 disabled:opacity-40"
                    disabled={page >= pageCount || loading}
                    onClick={() => setPage((current) => current + 1)}
                    type="button"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </section>
    </>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[#E8E1D4] bg-white p-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F7F1E2] text-[#80651F]">
        {icon}
      </span>
      <div>
        <p className="text-xl font-semibold">{value}</p>
        <p className="text-xs text-[#6F675B]">{label}</p>
      </div>
    </div>
  );
}

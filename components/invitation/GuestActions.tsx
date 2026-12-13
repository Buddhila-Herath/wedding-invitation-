"use client";

import { useState, type FormEvent } from "react";
import { CalendarPlus, Check, MapPin } from "lucide-react";
import { request } from "@/lib/api-client";
import { googleCalendarUrl, icsFile } from "@/lib/wedding/calendar";
import { googleDirectionsUrl, toPoint } from "@/lib/wedding/location";
import type { PublicInvitation } from "@/lib/types";
import { useToast } from "@/components/ui/Toast";
import { inviteTitle, isWedding, siteDate, siteTime } from "@/lib/wedding/events";

const outline = "inline-flex items-center justify-center gap-2 rounded-full border border-[color:var(--w-accent,#B89546)] px-5 py-3 text-sm";
const field = "mt-1 w-full rounded-xl border border-[#E6E0D4] bg-white px-4 py-3 text-[#222222]";

export default function GuestActions({ token, invitation }: { token: string; invitation: PublicInvitation }) {
  const { wedding } = invitation;
  const [reply, setReply] = useState(invitation.guest);
  const [editing, setEditing] = useState(invitation.guest.rsvpStatus === "pending");
  const [attending, setAttending] = useState(invitation.guest.rsvpStatus !== "declined");
  const [count, setCount] = useState(invitation.guest.rsvpCount || (invitation.guest.guestType === "couple" ? 2 : 1));
  const [message, setMessage] = useState(invitation.guest.rsvpMessage);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();

  const event = {
    title: inviteTitle(wedding),
    date: siteDate(wedding),
    time: siteTime(wedding),
    location: [wedding.venueName, wedding.venueAddress].filter(Boolean).join(", "),
  };

  const point = toPoint(wedding.venueLatitude, wedding.venueLongitude);
  const directionsUrl = wedding.googleMapsUrl || (point ? googleDirectionsUrl(`${point.lat},${point.lng}`) : "");

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setSaving(true);
    setError("");
    try {
      const saved = await request<Pick<PublicInvitation["guest"], "rsvpStatus" | "rsvpCount" | "rsvpMessage">>(
        `/api/invitations/${encodeURIComponent(token)}/rsvp`,
        { method: "POST", body: JSON.stringify({ attending, count, message }) },
      );
      setReply({ ...reply, ...saved });
      setEditing(false);
      toast.success(attending ? "Your reply is saved. We cannot wait to see you!" : "Your reply is saved. Thank you for letting us know.");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save your reply.");
    } finally {
      setSaving(false);
    }
  }

  function downloadCalendar() {
    const url = URL.createObjectURL(new Blob([icsFile(event)], { type: "text/calendar" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = isWedding(wedding) ? "wedding.ics" : "event.ics";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="bg-[color:var(--w-bg,#FAF9F6)] px-4 pb-20 font-(family-name:--font-montserrat) text-[color:var(--w-text,#222222)]">
      <div className="mx-auto max-w-lg rounded-3xl border border-[color:var(--w-accent,#B89546)]/30 bg-white/70 p-6 text-center shadow-lg sm:p-8">
        <h2 className="font-(family-name:--font-cormorant) text-3xl">Will you join us?</h2>
        {!editing ? (
          <div className="mt-4" role="status">
            <p className="flex items-center justify-center gap-2">
              <Check size={18} aria-hidden="true" />
              {reply.rsvpStatus === "accepted" ? `Thank you! We are expecting ${reply.rsvpCount}.` : "Thank you for letting us know."}
            </p>
            <button className="mt-3 text-sm underline" onClick={() => setEditing(true)} type="button">Change my reply</button>
          </div>
        ) : (
          <form className="mt-5 space-y-4 text-left text-sm" onSubmit={submit}>
            <div className="grid grid-cols-2 gap-3">
              {[true, false].map((choice) => (
                <button
                  aria-pressed={attending === choice}
                  className={`rounded-xl border border-[color:var(--w-accent,#B89546)] px-3 py-3 ${attending === choice ? "bg-[color:var(--w-accent,#B89546)] text-white" : ""}`}
                  key={String(choice)}
                  onClick={() => setAttending(choice)}
                  type="button"
                >
                  {choice ? "Joyfully accept" : "Sadly decline"}
                </button>
              ))}
            </div>
            {attending && (
              <label className="block">
                How many people are coming?
                <input className={field} max={20} min={1} onChange={(e) => setCount(Number(e.target.value))} required type="number" value={count} />
              </label>
            )}
            <label className="block">
              {isWedding(wedding) ? "Message for the couple" : "Message for the host"} (optional)
              <textarea className={field} maxLength={500} onChange={(e) => setMessage(e.target.value)} rows={3} value={message} />
            </label>
            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-red-700" role="alert">{error}</p>}
            <button className="w-full rounded-full bg-[color:var(--w-accent,#B89546)] px-5 py-3 font-medium text-white disabled:opacity-60" disabled={saving} type="submit">
              {saving ? "Sending..." : "Send reply"}
            </button>
          </form>
        )}

        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          {event.date && (
            <>
              <a className={outline} href={googleCalendarUrl(event)} rel="noreferrer" target="_blank"><CalendarPlus size={16} aria-hidden="true" /> Google Calendar</a>
              <button className={outline} onClick={downloadCalendar} type="button"><CalendarPlus size={16} aria-hidden="true" /> Apple / Outlook</button>
            </>
          )}
          {directionsUrl && (
            <a className={outline} href={directionsUrl} rel="noreferrer" target="_blank"><MapPin size={16} aria-hidden="true" /> Directions</a>
          )}
        </div>
      </div>
    </section>
  );
}

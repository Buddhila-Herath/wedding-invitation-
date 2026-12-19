"use client";

import { useEffect, useState } from "react";
import { Bars, ChartCard, Columns, Donut, StatTile, STATUS, type Datum } from "@/components/charts/Charts";
import type { Guest } from "@/components/admin/guest-types";
import { coupleRequest } from "@/lib/couple-client";
import { ACCOUNT_TOKEN } from "@/lib/couple-token";
import { engagement } from "@/lib/guests/insights";

type Data = { guests: Guest[]; wishes: { id: string }[] };

/** The owner's own numbers: who is coming, who has not answered, and how invitations went out. */
export default function GuestInsights({ liveVersion }: { liveVersion: number }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    coupleRequest<Data>(`/api/couple/${ACCOUNT_TOKEN}`)
      .then((next) => { if (current) setData(next); })
      .catch((loadError: unknown) => { if (current) setError(loadError instanceof Error ? loadError.message : "Unable to load your numbers."); });
    return () => { current = false; };
  }, [liveVersion]);

  if (error) return <p className="text-sm text-red-700" role="alert">{error}</p>;
  if (!data) return <p className="text-sm text-[#6F675B]">Loading...</p>;

  // Cancelled links are not part of the guest list any more.
  const guests = data.guests.filter((guest) => guest.invitationStatus === "active");
  const by = (status: Guest["rsvpStatus"], list = guests) => list.filter((guest) => (guest.rsvpStatus ?? "pending") === status).length;
  const accepted = by("accepted");
  const declined = by("declined");
  const waiting = by("pending");
  const people = guests.reduce((sum, guest) => sum + (guest.rsvpStatus === "accepted" ? guest.rsvpCount ?? 0 : 0), 0);
  const rate = guests.length ? Math.round(((accepted + declined) / guests.length) * 100) : 0;
  const reach = engagement(data.guests);

  const replies: Datum[] = [
    { label: "Accepted", value: accepted, color: STATUS.good },
    { label: "No reply yet", value: waiting, color: STATUS.warning },
    { label: "Declined", value: declined, color: STATUS.critical },
  ];
  const types: Datum[] = (["individual", "couple", "family"] as const).map((type) => {
    const list = guests.filter((guest) => guest.guestType === type);
    return { label: { individual: "Individuals", couple: "Couples", family: "Families" }[type], value: list.length, note: `${by("accepted", list)} accepted` };
  });
  // From invitation to reply: where guests stop.
  const funnel: Datum[] = [
    { label: "Invited", value: reach.invited },
    { label: "Opened their link", value: reach.opened, note: `${reach.openRate}%` },
    { label: "Replied", value: reach.replied, note: `${reach.replyRate}%` },
    { label: "Coming", value: reach.accepted },
  ];
  const sending: Datum[] = [
    { label: "Sent by email", value: guests.filter((guest) => guest.emailStatus === "sent").length },
    { label: "Sent by WhatsApp", value: guests.filter((guest) => guest.whatsAppStatus === "sent").length },
    { label: "Waiting in the WhatsApp queue", value: guests.filter((guest) => guest.whatsAppStatus === "queued").length },
    { label: "Not sent from here", value: guests.filter((guest) => guest.emailStatus !== "sent" && guest.whatsAppStatus !== "sent" && guest.whatsAppStatus !== "queued").length },
  ];
  // Replies per day, for the last 14 days.
  const days: Datum[] = Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - 13 + index);
    const key = date.toDateString();
    return { label: date.toLocaleDateString("en", { day: "numeric", month: "short" }), value: guests.filter((guest) => guest.rsvpAt && new Date(guest.rsvpAt).toDateString() === key).length };
  });

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Invitations" value={String(guests.length)} />
        <StatTile label="People coming" note="Counted from accepted replies" value={String(people)} />
        <StatTile label="Replied" note={`${accepted + declined} of ${guests.length}`} value={`${rate}%`} />
        <StatTile label="Opened their link" note={`${reach.opened} of ${reach.invited}`} value={`${reach.openRate}%`} />
        <StatTile label="Opened, no reply" note="Good ones to remind" value={String(reach.openedNoReply)} />
        <StatTile label="Never opened" note="Check their email or number" value={String(reach.neverOpened)} />
        <StatTile label="Wishes" note={`${guests.filter((guest) => guest.rsvpMessage).length} messages with replies`} value={String(data.wishes.length)} />
        <StatTile label="Accepted" value={String(accepted)} />
        <StatTile label="Declined" value={String(declined)} />
        <StatTile label="No reply yet" value={String(waiting)} />
        <StatTile label="Cancelled links" value={String(data.guests.length - guests.length)} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <ChartCard data={funnel} title="From invitation to reply"><Bars data={funnel} /></ChartCard>
        <ChartCard data={replies} title="Replies"><Donut data={replies} totalLabel="invitations" /></ChartCard>
        <ChartCard data={types} title="Who you invited"><Bars data={types} /></ChartCard>
        <ChartCard data={days} title="Replies in the last 14 days"><Columns data={days} /></ChartCard>
        <ChartCard data={sending} title="How invitations went out"><Bars data={sending} /></ChartCard>
      </div>
    </div>
  );
}

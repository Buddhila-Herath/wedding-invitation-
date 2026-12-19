import { internationalNumber } from "@/lib/guests/share";
import { renderWhatsAppMessage, type WhatsAppKind, type WhatsAppWording } from "@/lib/i18n/whatsapp";
import { connectToDatabase } from "@/lib/server/mongodb";
import { takeSendSlot } from "@/lib/server/rate-limit";
import Guest from "@/models/Guest";
import WhatsAppJob from "@/models/WhatsAppJob";
import WhatsAppSession from "@/models/WhatsAppSession";
import WhatsAppSettings from "@/models/WhatsAppSettings";

/** The worker stamps the session every ~5 s; older than this means it is not running. */
const ALIVE_MS = 60_000;

type LimitsDoc = { dailyCap?: number; avgGapS?: number; restEvery?: number; restAvgS?: number; sendFrom?: number; sendUntil?: number; timeZone?: string };
type SessionDoc = {
  state?: string; qr?: string; qrAt?: Date; number?: string; pausedReason?: string; heartbeatAt?: Date;
  sentDay?: string; sentToday?: number; nextSendAt?: Date; lastSentAt?: Date; limits?: LimitsDoc; command?: string;
};

export type Delivered = { state: "sent" } | { state: "queued" } | { state: "skipped"; reason: string } | { state: "failed"; error: string };

export async function readSession() {
  await connectToDatabase();
  return WhatsAppSession.findById("primary").lean<SessionDoc | null>();
}

const alive = (session: SessionDoc | null) => Boolean(session?.heartbeatAt && Date.now() - new Date(session.heartbeatAt).getTime() < ALIVE_MS);

/** Whether the linked number can take messages right now, and what to tell people when it cannot. */
export async function webWhatsAppStatus(): Promise<{ usable: boolean; state: string; note?: string }> {
  const session = await readSession();
  if (!alive(session)) return { usable: false, state: "offline", note: "WhatsApp sending is switched off right now. Ask the platform admin to start it." };
  const state = session?.state ?? "disconnected";
  if (state === "ready" || state === "paused") return { usable: true, state };
  return { usable: false, state, note: "WhatsApp is not linked right now. Ask the platform admin to link the number." };
}

export type QueueSite = {
  eventType?: string; groomName?: string; brideName?: string; eventTitle?: string; hostName?: string; eventLabel?: string;
  language?: string; whatsappInvitationText?: string; whatsappReminderText?: string;
};
type QueueGuest = { _id: unknown; guestType?: string; primaryGuestName: string; secondaryGuestName?: string; familyName?: string; phone?: string };

/** Fields a site needs for its WhatsApp wording; select them wherever a site is loaded for sending. */
export const SITE_WORDING_FIELDS = "eventType eventLabel groomName brideName eventTitle hostName language whatsappInvitationText whatsappReminderText";

/** The admin's default wording as stored, ready for renderWhatsAppMessage. */
export async function adminWording(): Promise<WhatsAppWording> {
  await connectToDatabase();
  const stored = await WhatsAppSettings.findById("primary").lean<{ wording?: WhatsAppWording } | null>();
  return stored?.wording ?? {};
}

/**
 * Puts one message in the queue. The worker sends it later, one at a time and with pauses, so this only
 * writes the job; `newTokenHash` is the guest's new link, which the worker applies once the message is out.
 */
export async function enqueueWhatsApp(input: { weddingId: string; guest: QueueGuest; site: QueueSite; link: string; kind: WhatsAppKind; newTokenHash?: string }): Promise<Delivered> {
  const { guest, site } = input;
  const to = internationalNumber(guest.phone ?? "");
  if (!to) return { state: "failed", error: "Add the guest's number starting with + and the country code." };
  await connectToDatabase();
  const guestId = String(guest._id);
  if (await WhatsAppJob.exists({ guestId, status: { $in: ["queued", "sending"] } })) return { state: "skipped", reason: "Already waiting in the WhatsApp queue." };
  if (!await takeSendSlot(input.weddingId, "whatsapp")) return { state: "failed", error: "Today's WhatsApp limit for this site is used up. Try again tomorrow." };

  const text = renderWhatsAppMessage({
    kind: input.kind,
    site,
    guest: { guestType: (guest.guestType as "individual" | "family" | "couple" | undefined) ?? "individual", primaryGuestName: guest.primaryGuestName, secondaryGuestName: guest.secondaryGuestName, familyName: guest.familyName },
    link: input.link,
    couple: input.kind === "reminder" ? site.whatsappReminderText : site.whatsappInvitationText,
    admin: await adminWording(),
  });
  await WhatsAppJob.create({ weddingId: input.weddingId, guestId, to, phone: guest.phone, text, kind: input.kind, newTokenHash: input.newTokenHash });
  await Guest.updateOne({ _id: guest._id }, { whatsAppQueuedTo: guest.phone });
  return { state: "queued" };
}

export type QueueStatus = {
  connected: boolean;
  state: string;
  paused: boolean;
  pausedReason?: string;
  /** This site's messages still waiting (or being sent). */
  queued: number;
  /** About how long until this site's queued messages are all out (excludes waiting for the morning). */
  etaSeconds: number;
  dailyCap: number;
  sendFrom: number;
  sendUntil: number;
  timeZone: string;
  /** Only for the admin. */
  sentToday?: number;
  queuedAll?: number;
  number?: string;
};

function eta(limits: LimitsDoc | undefined, ahead: number) {
  const gap = limits?.avgGapS ?? 60;
  const restEvery = limits?.restEvery ?? 15;
  const rest = limits?.restAvgS ?? 450;
  return Math.round(ahead * gap + Math.floor(ahead / restEvery) * rest);
}

/** The queue as one site sees it. Pass `admin` for the whole queue and the linked number. */
export async function queueStatus(weddingId: string | null, admin = false): Promise<QueueStatus> {
  const session = await readSession();
  await connectToDatabase();
  const live = alive(session);
  const state = live ? (session?.state ?? "disconnected") : "offline";
  const filter = { status: { $in: ["queued", "sending"] } };
  const [queued, queuedAll] = await Promise.all([
    weddingId ? WhatsAppJob.countDocuments({ ...filter, weddingId }) : Promise.resolve(0),
    WhatsAppJob.countDocuments(filter),
  ]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: session?.limits?.timeZone ?? "Asia/Colombo" }).format(new Date());
  const status: QueueStatus = {
    connected: state === "ready" || state === "paused",
    state,
    paused: state === "paused",
    pausedReason: state === "paused" ? session?.pausedReason : undefined,
    queued: weddingId ? queued : queuedAll,
    // One number serves every site, so the wait counts everything queued before and including this site's messages.
    etaSeconds: eta(session?.limits, queuedAll),
    dailyCap: session?.limits?.dailyCap ?? 100,
    sendFrom: session?.limits?.sendFrom ?? 8,
    sendUntil: session?.limits?.sendUntil ?? 21,
    timeZone: session?.limits?.timeZone ?? "Asia/Colombo",
  };
  if (admin) {
    status.sentToday = session?.sentDay === today ? Number(session?.sentToday) || 0 : 0;
    status.queuedAll = queuedAll;
    status.number = session?.number;
  }
  return status;
}

import { ADMIN_CHANNEL, coupleChannel, type RealtimeEvent } from "@/lib/realtime/shared";
import { pushMessage } from "@/lib/realtime/messages";
import { adminMail, coupleMail } from "@/lib/mail-messages";
import { mailAdmin, mailCouple } from "@/lib/server/mail";
import { publish } from "@/lib/server/realtime";
import { sendPush } from "@/lib/server/push";

/**
 * Tells the admin something happened: live on an open dashboard, and as a phone/desktop
 * notification on devices that turned notifications on, and by email for the events that matter. Never throws.
 */
export async function notifyAdmin(event: RealtimeEvent, data: Record<string, unknown>) {
  const push = pushMessage({ event, data });
  await Promise.all([publish(ADMIN_CHANNEL, event, data), push ? sendPush({ type: "admin" }, push) : null, mailAdmin(adminMail({ event, data }))]);
}

/** Same, for one couple account. */
export async function notifyCouple(coupleId: string | undefined | null, event: RealtimeEvent, data: Record<string, unknown>) {
  if (!coupleId) return;
  const push = pushMessage({ event, data });
  await Promise.all([publish(coupleChannel(coupleId), event, data), push ? sendPush({ type: "couple", id: coupleId }, push) : null, mailCouple(coupleId, coupleMail({ event, data }))]);
}

import { ADMIN_CHANNEL, coupleChannel, type RealtimeEvent } from "@/lib/realtime/shared";
import { publish } from "@/lib/server/realtime";

/** Tell the admin dashboard something happened. Never throws. */
export async function notifyAdmin(event: RealtimeEvent, data: Record<string, unknown>) {
  await publish(ADMIN_CHANNEL, event, data);
}

/** Tell one couple's dashboard something happened. Never throws. */
export async function notifyCouple(coupleId: string | undefined | null, event: RealtimeEvent, data: Record<string, unknown>) {
  if (!coupleId) return;
  await publish(coupleChannel(coupleId), event, data);
}

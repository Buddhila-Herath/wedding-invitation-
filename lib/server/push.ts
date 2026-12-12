import webpush from "web-push";
import { connectToDatabase } from "@/lib/server/mongodb";
import PushSubscriptionModel from "@/models/PushSubscription";

/** Push is on only when the VAPID keys are set (generate them once with `npm run push:keys`). */
export function pushConfigured() {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export const vapidPublicKey = () => process.env.VAPID_PUBLIC_KEY?.trim() ?? "";

/** Test-only: extra push hosts (host:port) the server may send to, such as a fake push service. Leave unset in production. */
export const extraPushHosts = () => (process.env.PUSH_TEST_HOSTS ?? "").split(",").map((host) => host.trim()).filter(Boolean);

let configured = false;
function configure() {
  if (configured) return;
  const subject = process.env.VAPID_SUBJECT?.trim() || `mailto:${process.env.EMAIL_FROM?.trim() || "admin@example.com"}`;
  webpush.setVapidDetails(subject, process.env.VAPID_PUBLIC_KEY!.trim(), process.env.VAPID_PRIVATE_KEY!.trim());
  configured = true;
}

/**
 * Sends a notification to every device of one owner (all admin devices, or one couple's devices).
 * Devices that the push service says are gone (404/410) are forgotten. Never throws.
 */
export async function sendPush(owner: { type: "admin" | "couple"; id?: string }, payload: { title: string; body: string; url: string; tag: string }) {
  if (!pushConfigured()) return { sent: 0 };
  try {
    configure();
    await connectToDatabase();
    const filter = owner.type === "admin" ? { ownerType: "admin" } : { ownerType: "couple", ownerId: owner.id };
    const devices = await PushSubscriptionModel.find(filter).limit(50).lean<{ _id: unknown; endpoint: string; keys: { p256dh: string; auth: string } }[]>();
    let sent = 0;
    await Promise.all(devices.map(async (device) => {
      try {
        await webpush.sendNotification({ endpoint: device.endpoint, keys: device.keys }, JSON.stringify(payload), { TTL: 24 * 60 * 60, urgency: "high", timeout: 10_000 });
        sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await PushSubscriptionModel.deleteOne({ _id: device._id });
        else console.error("A push notification was not delivered:", status ?? (error instanceof Error ? error.message : error));
      }
    }));
    return { sent };
  } catch (error) {
    console.error("Sending push notifications failed:", error);
    return { sent: 0 };
  }
}

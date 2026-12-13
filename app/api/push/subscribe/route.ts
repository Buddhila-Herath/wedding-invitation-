import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/server/auth";
import { getAuthenticatedCouple } from "@/lib/server/couple-auth";
import { jsonError, readJson, verifySameOrigin } from "@/lib/server/http";
import { connectToDatabase } from "@/lib/server/mongodb";
import { extraPushHosts, pushConfigured } from "@/lib/server/push";
import { allowRequest } from "@/lib/server/rate-limit";
import { pushSubscribeSchema, pushUnsubscribeSchema } from "@/lib/validations/push";
import PushSubscriptionModel from "@/models/PushSubscription";

const MAX_DEVICES = 10;

/** The signed-in admin or couple this device belongs to. The owner always comes from the session. */
async function owner(as: "admin" | "couple") {
  if (as === "admin") {
    const admin = await getAuthenticatedAdmin();
    return admin ? { ownerType: "admin" as const, ownerId: String(admin._id) } : null;
  }
  const couple = await getAuthenticatedCouple();
  return couple ? { ownerType: "couple" as const, ownerId: couple._id } : null;
}

/** Saves this device so it gets notifications. Re-subscribing the same device moves it to the current owner. */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    if (!pushConfigured()) return jsonError("Notifications are not set up on this site yet.", 503);
    if (!await allowRequest("push-subscribe", 30, 60 * 60_000)) return jsonError("Too many requests. Try again later.", 429);
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = pushSubscribeSchema(extraPushHosts()).safeParse(body.data);
    if (!parsed.success) return jsonError("This browser's notification details are not valid.", 400);
    const who = await owner(parsed.data.as);
    if (!who) return jsonError("Please sign in.", 401);
    await connectToDatabase();
    const { endpoint, keys } = parsed.data.subscription;
    await PushSubscriptionModel.updateOne({ endpoint }, { $set: { ...who, keys, deviceLabel: parsed.data.deviceLabel } }, { upsert: true });
    // Keep only the newest few devices per person.
    const extra = await PushSubscriptionModel.find(who).sort({ updatedAt: -1 }).skip(MAX_DEVICES).select("_id").lean<{ _id: unknown }[]>();
    if (extra.length) await PushSubscriptionModel.deleteMany({ _id: { $in: extra.map((item) => item._id) } });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Saving a push subscription failed:", error);
    return jsonError("Unable to turn on notifications.", 500);
  }
}

/** Turns notifications off for this device. Only its owner can remove it. */
export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) return jsonError("Invalid request origin.", 403);
  try {
    const body = await readJson(request);
    if (body.error) return body.error;
    const parsed = pushUnsubscribeSchema.safeParse(body.data);
    if (!parsed.success) return jsonError("Invalid request.", 400);
    const [admin, couple] = await Promise.all([owner("admin"), owner("couple")]);
    const owners = [admin, couple].filter((item) => item !== null);
    if (!owners.length) return jsonError("Please sign in.", 401);
    await connectToDatabase();
    await PushSubscriptionModel.deleteOne({ endpoint: parsed.data.endpoint, $or: owners });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Removing a push subscription failed:", error);
    return jsonError("Unable to turn off notifications.", 500);
  }
}

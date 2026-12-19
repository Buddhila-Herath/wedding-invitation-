import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { connectToDatabase } from "@/lib/server/mongodb";

type Counter = { _id: string; attempts: number; windowStartedAt: Date; expiresAt: Date };

const hashKey = (...parts: string[]) => createHash("sha256").update(parts.join("\n")).digest("hex");

async function counters() {
  const connection = await connectToDatabase();
  const collection = connection.connection.db!.collection<Counter>("login_attempts");
  await collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  return collection;
}

/** Counts one use of a limited action in a fixed window. Returns false once `max` is passed. */
async function count(key: string, max: number, windowMs: number, increment = 1) {
  const collection = await counters();
  const now = new Date();
  const threshold = new Date(now.getTime() - windowMs);
  const result = await collection.findOneAndUpdate(
    { _id: key },
    [{
      $set: {
        attempts: { $cond: [{ $lt: [{ $ifNull: ["$windowStartedAt", new Date(0)] }, threshold] }, increment, { $add: [{ $ifNull: ["$attempts", 0] }, increment] }] },
        windowStartedAt: { $cond: [{ $lt: [{ $ifNull: ["$windowStartedAt", new Date(0)] }, threshold] }, now, "$windowStartedAt"] },
        expiresAt: new Date(now.getTime() + windowMs * 2),
      },
    }],
    { upsert: true, returnDocument: "after" },
  );
  return Number(result?.attempts ?? 0) <= max;
}

/** Failed or successful sign-ins allowed per 15 minutes, per email and per address. LOGIN_ATTEMPT_LIMIT can change it (1 to 100). */
const loginLimit = () => Math.min(100, Math.max(1, Math.trunc(Number(process.env.LOGIN_ATTEMPT_LIMIT)) || 5));

/** Organizer sign-ups allowed per hour from one address. COUPLE_REGISTER_LIMIT can change it (1 to 100). */
export const registerLimit = () => Math.min(100, Math.max(1, Math.trunc(Number(process.env.COUPLE_REGISTER_LIMIT)) || 10));

export async function allowLoginAttempt(email: string, address: string) {
  const results = await Promise.all([
    count(hashKey("login-email", email.toLowerCase()), loginLimit(), 15 * 60_000),
    count(hashKey("login-address", address), loginLimit(), 15 * 60_000),
  ]);
  return results.every(Boolean);
}

/**
 * The caller's address. Each proxy in front of the app appends the address it saw to X-Forwarded-For, so the
 * leftmost entries are whatever the client claimed. Count back from the right past the proxies you run
 * (TRUSTED_PROXY_HOPS, default 1) and take that entry, which a client cannot forge.
 */
export async function clientAddress() {
  const list = await headers();
  const hops = Math.min(10, Math.max(1, Math.trunc(Number(process.env.TRUSTED_PROXY_HOPS)) || 1));
  const chain = (list.get("x-forwarded-for") ?? "").split(",").map((part) => part.trim()).filter(Boolean);
  return chain[Math.max(0, chain.length - hops)] || list.get("x-real-ip")?.trim() || "unknown";
}

/** For public endpoints: false means this caller (and optional extra key such as a link) has done too much. */
export async function allowRequest(scope: string, max: number, windowMs: number, extra = "") {
  return count(hashKey("req", scope, await clientAddress(), extra), max, windowMs);
}

/** Same, counted for one thing (such as an invitation link) no matter who asks. */
export async function allowFor(scope: string, subject: string, max: number, windowMs: number) {
  return count(hashKey("for", scope, subject), max, windowMs);
}

const DAY = 24 * 60 * 60_000;
export const dailySendCap = () => Math.max(1, Math.trunc(Number(process.env.SEND_DAILY_CAP)) || 300);

/** One email or WhatsApp message for this wedding. False when today's allowance is used up. */
export async function takeSendSlot(weddingId: string, channel: "email" | "whatsapp") {
  return count(hashKey("send", channel, weddingId), dailySendCap(), DAY);
}

/** Whether today's allowance is already used up, without using any of it. */
export async function sendCapReached(weddingId: string, channel: "email" | "whatsapp") {
  const collection = await counters();
  const found = await collection.findOne({ _id: hashKey("send", channel, weddingId) });
  return Boolean(found && found.windowStartedAt.getTime() > Date.now() - DAY && found.attempts >= dailySendCap());
}

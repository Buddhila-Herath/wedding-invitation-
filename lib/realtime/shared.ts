import { createHmac } from "node:crypto";

/** Which live-update service is used. Chosen with REALTIME_PROVIDER; "none" means dashboards poll instead. */
export type RealtimeProvider = "ws" | "ably" | "none";

export function realtimeProvider(value: string | undefined): RealtimeProvider {
  const wanted = (value ?? "").trim().toLowerCase();
  return wanted === "ws" || wanted === "ably" ? wanted : "none";
}

/** One channel for the admin, one per couple account. A listener only ever gets a token for its own channel. */
export const ADMIN_CHANNEL = "admin";
export const coupleChannel = (coupleId: string) => `couple-${coupleId}`;
export const isValidChannel = (value: string) => value === ADMIN_CHANNEL || /^couple-[0-9a-f-]{36}$/.test(value);

/** Every event the dashboards understand. */
export type RealtimeEvent =
  | "payment.submitted" | "payment.resubmitted"
  | "payment.approved" | "payment.rejected"
  | "request.submitted" | "request.updated"
  | "rsvp.received" | "wish.received"
  | "send.completed" | "send.failed"
  | "security.alert"
  | "site.suspended" | "site.reactivated";

/**
 * A signed Ably token request (https://ably.com/docs/api/rest-api#request-token), made without the Ably SDK.
 * The key secret never leaves the server; the request only allows subscribing to one channel.
 */
export function signAblyTokenRequest(apiKey: string, channel: string, clientId: string, now = Date.now(), nonce = cryptoNonce()) {
  const [keyName, keySecret] = apiKey.split(":");
  if (!keyName || !keySecret) throw new Error("ABLY_API_KEY must look like appId.keyId:secret.");
  const ttl = 60 * 60 * 1000;
  const capability = JSON.stringify({ [channel]: ["subscribe"] });
  const timestamp = now;
  const text = [keyName, ttl, capability, clientId, timestamp, nonce, ""].join("\n");
  const mac = createHmac("sha256", keySecret).update(text).digest("base64");
  return { keyName, ttl, capability, clientId, timestamp, nonce, mac };
}

function cryptoNonce() {
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

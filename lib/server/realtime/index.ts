import { SignJWT } from "jose";
import { realtimeProvider, signAblyTokenRequest, type RealtimeEvent } from "@/lib/realtime/shared";

export const provider = () => realtimeProvider(process.env.REALTIME_PROVIDER);

const wsSecret = () => {
  const secret = process.env.REALTIME_SERVER_SECRET ?? "";
  if (Buffer.byteLength(secret) < 32) throw new Error("REALTIME_SERVER_SECRET must contain at least 32 bytes.");
  return secret;
};

/**
 * Sends one live event to everyone listening on a channel. Never throws: a notification that
 * cannot be delivered must not break the payment or RSVP that caused it.
 */
export async function publish(channel: string, event: RealtimeEvent, data: Record<string, unknown>) {
  try {
    const kind = provider();
    if (kind === "ws") {
      const base = process.env.REALTIME_SERVER_URL?.trim();
      if (!base) throw new Error("REALTIME_SERVER_URL is not set.");
      const response = await fetch(new URL("/publish", base), {
        method: "POST",
        headers: { authorization: `Bearer ${wsSecret()}`, "content-type": "application/json" },
        body: JSON.stringify({ channel, event, data }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error(`Realtime server answered ${response.status}.`);
    } else if (kind === "ably") {
      const key = process.env.ABLY_API_KEY ?? "";
      const response = await fetch(`https://rest.ably.io/channels/${encodeURIComponent(channel)}/messages`, {
        method: "POST",
        headers: { authorization: `Basic ${Buffer.from(key).toString("base64")}`, "content-type": "application/json" },
        body: JSON.stringify({ name: event, data: JSON.stringify(data) }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error(`Ably answered ${response.status}.`);
    }
  } catch (error) {
    console.error(`Live notification "${event}" was not delivered:`, error instanceof Error ? error.message : error);
  }
}

export type ListenTicket =
  | { provider: "none" }
  | { provider: "ws"; url: string; channel: string }
  | { provider: "ably"; url: string; channel: string };

/** What a signed-in dashboard needs to listen on its own channel, and nothing more. */
export async function listenTicket(channel: string, clientId: string): Promise<ListenTicket> {
  const kind = provider();
  if (kind === "ws") {
    const publicUrl = process.env.REALTIME_PUBLIC_URL?.trim() || process.env.REALTIME_SERVER_URL?.trim();
    if (!publicUrl) return { provider: "none" };
    const token = await new SignJWT({ ch: channel })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(clientId)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(wsSecret()));
    const url = new URL("/listen", publicUrl.replace(/^http/, "ws"));
    url.searchParams.set("token", token);
    return { provider: "ws", url: url.toString(), channel };
  }
  if (kind === "ably") {
    const request = signAblyTokenRequest(process.env.ABLY_API_KEY ?? "", channel, clientId);
    const response = await fetch(`https://rest.ably.io/keys/${encodeURIComponent(request.keyName)}/requestToken`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`Ably token request failed (${response.status}).`);
    const { token } = await response.json() as { token: string };
    const url = new URL("https://realtime.ably.io/sse");
    url.searchParams.set("v", "1.2");
    url.searchParams.set("channels", channel);
    url.searchParams.set("accessToken", token);
    return { provider: "ably", url: url.toString(), channel };
  }
  return { provider: "none" };
}


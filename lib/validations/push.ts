import { z } from "zod";

/** The browser push services. The server only ever sends to these, so a subscription cannot point it at another address. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^(web\.push|[a-z0-9.-]+\.push)\.apple\.com$/, /^[a-z0-9.-]+\.notify\.windows\.com$/];

export function isPushEndpoint(value: string, extraHosts: string[] = []) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    return PUSH_HOSTS.some((pattern) => pattern.test(url.hostname)) || extraHosts.includes(url.host);
  } catch {
    return false;
  }
}

const base64url = (max: number) => z.string().min(8).max(max).regex(/^[A-Za-z0-9_-]+=*$/);

export const pushSubscribeSchema = (extraHosts: string[] = []) => z.object({
  as: z.enum(["admin", "couple"]),
  subscription: z.object({
    endpoint: z.string().max(1000).refine((value) => isPushEndpoint(value, extraHosts), "Not a browser push service."),
    expirationTime: z.number().nullable().optional(),
    keys: z.object({ p256dh: base64url(200), auth: base64url(100) }).strict(),
  }).strict(),
  deviceLabel: z.string().trim().max(120).optional().default(""),
}).strict();

export const pushUnsubscribeSchema = z.object({ endpoint: z.string().max(1000) }).strict();

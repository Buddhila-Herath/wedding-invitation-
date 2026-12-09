/**
 * Public address of the site. Set APP_URL for staging or production.
 * When it is empty, the address of the incoming request is used, so any local host or IP works.
 */
export function getConfiguredAppUrl() {
  return process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || undefined;
}

export function getAppUrl(request: Request) {
  const configured = getConfiguredAppUrl();
  if (configured) return new URL(configured);
  // The Host header can be forged by a proxy or client, and these links go out by email and WhatsApp.
  if (process.env.NODE_ENV === "production") throw new Error("APP_URL must be set in production.");
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || url.protocol.replace(":", "");
  return new URL(`${protocol}://${host}`);
}

/** Absolute URL for share images. Without a configured address, only already-absolute URLs are kept. */
export function toShareImageUrl(value: string) {
  if (!value) return undefined;
  try {
    return new URL(value, getConfiguredAppUrl()).toString();
  } catch {
    return undefined;
  }
}

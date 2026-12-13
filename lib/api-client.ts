export type ApiResult<T> = { success: true; data: T } | { success: false; error: string };

let renewing: Promise<boolean> | null = null;

/** Asks the server for fresh sign-in tokens. Shared, so several failing requests renew only once. */
function renewSession() {
  renewing ??= fetch("/api/auth/refresh", { method: "POST", cache: "no-store" })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => { renewing = null; });
  return renewing;
}

let renewingCouple: Promise<boolean> | null = null;

/** Same, for a signed-in couple account. */
function renewCoupleSession() {
  renewingCouple ??= fetch("/api/couple-auth/refresh", { method: "POST", cache: "no-store" })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => { renewingCouple = null; });
  return renewingCouple;
}

/** fetch for signed-in calls: if the short-lived token has expired, renew it and try once more. */
export async function adminFetch(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  if (response.status === 401 && (url.startsWith("/api/couple/me") || url.startsWith("/api/account"))) {
    if (await renewCoupleSession()) return fetch(url, init);
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (typeof window !== "undefined") window.location.href = `${window.location.origin}/couple/login`;
    return response;
  }
  if (response.status !== 401 || !url.startsWith("/api/admin")) return response;
  if (await renewSession()) return fetch(url, init);
  // A full page load on purpose: it drops all client state of the expired session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (typeof window !== "undefined") window.location.href = `${window.location.origin}/admin/login`;
  return response;
}

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await adminFetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const result = (await response.json()) as ApiResult<T>;
  if (!response.ok || !result.success) {
    throw new Error(result.success ? "The request could not be completed." : result.error);
  }
  return result.data;
}

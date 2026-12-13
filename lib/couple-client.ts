import type { ApiResult } from "@/lib/api-client";

let renewing: Promise<boolean> | null = null;

function renew() {
  renewing ??= fetch("/api/couple-auth/refresh", { method: "POST", cache: "no-store" })
    .then((response) => response.ok).catch(() => false).finally(() => { renewing = null; });
  return renewing;
}

/** fetch for the couple's own account calls: renews an expired short token once, then sends them to sign in. */
export async function coupleFetch(url: string, init?: RequestInit) {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (response.status !== 401 || !url.startsWith("/api/account")) return response;
  if (await renew()) return fetch(url, { cache: "no-store", ...init });
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (typeof window !== "undefined") window.location.href = `${window.location.origin}/couple/login`;
  return response;
}

/** An API refusal that keeps the server's machine-readable reason (e.g. "profile_incomplete"). */
export class CoupleRequestError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string, readonly needs?: string[]) {
    super(message);
  }
}

export async function coupleRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await coupleFetch(url, {
    ...init,
    headers: { ...(typeof init?.body === "string" ? { "Content-Type": "application/json" } : {}), ...init?.headers },
  });
  const result = (await response.json()) as ApiResult<T> & { code?: string; needs?: string[] };
  if (!response.ok || !result.success) {
    throw new CoupleRequestError(result.success ? "The request could not be completed." : result.error, response.status, result.code, result.needs);
  }
  return result.data;
}

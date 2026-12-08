export type ApiResult<T> = { success: true; data: T } | { success: false; error: string };

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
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

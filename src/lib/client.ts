export type ApiResponse<T> = { ok: boolean; data?: T; error?: string };

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { "content-type": "application/json", ...(init.headers ?? {}) } : init?.headers,
    cache: "no-store"
  });

  const payload = (await res.json().catch(() => ({}))) as ApiResponse<T>;
  if (!res.ok || payload.ok === false) {
    throw new Error(payload.error ?? `Request failed (${res.status})`);
  }
  return payload.data as T;
}

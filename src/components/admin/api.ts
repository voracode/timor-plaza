/**
 * Browser-side client for the staff API (/api/admin/**, /api/upload, /api/auth/**).
 *
 *   const tenant = await adminFetch<Tenant>("/api/admin/tenants", { method: "POST", body: {...} });
 *   await adminFetch(`/api/admin/tenants/${id}`, { method: "PATCH", body: { name: "…" } });
 *   await adminFetch("/api/upload", { method: "POST", body: formData });          // multipart
 *   const page = await adminFetch<Page<T>>("/api/admin/tenants", { query: { q: "burger", page: 2 } });
 *
 * Errors use the server's single error shape and surface as `AdminApiError`, with
 * `fields` ready to mark invalid inputs (`{ name: ["Required"] }`).
 */

export class AdminApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields: Record<string, string[]> = {},
    public readonly retryAfterSec?: number,
  ) {
    super(message);
    this.name = "AdminApiError";
  }

  /** First message for a field, or null. */
  fieldError(name: string): string | null {
    return this.fields[name]?.[0] ?? null;
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

export interface AdminFetchInit {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Plain objects are sent as JSON, `FormData` as multipart. */
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

function withQuery(path: string, query?: Query): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}${path.includes("?") ? "&" : "?"}${qs}` : path;
}

export async function adminFetch<T = unknown>(path: string, init: AdminFetchInit = {}): Promise<T> {
  const { method = "GET", body, query, signal } = init;
  const headers: Record<string, string> = { Accept: "application/json" };
  let payload: BodyInit | undefined;

  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(withQuery(path, query), { method, headers, body: payload, signal, credentials: "same-origin" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new AdminApiError(0, "NETWORK", "Cannot reach the server. Check your connection and try again.");
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string; fields?: Record<string, string[]>; retryAfterSec?: number } } | null)?.error;
    // Session expired mid-use: send the user to sign in again, then back here.
    if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/admin/login")) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears all client state when the session has expired
      window.location.href =`/admin/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    }
    throw new AdminApiError(res.status, e?.code ?? "ERROR", e?.message ?? `Request failed (${res.status})`, e?.fields ?? {}, e?.retryAfterSec);
  }

  return data as T;
}

/** Human message for any thrown value, for toasts. */
export function errorMessage(error: unknown): string {
  if (error instanceof AdminApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong";
}

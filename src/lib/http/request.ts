import "server-only";
import { type z } from "zod";
import { Errors } from "./errors";

// ─── Client IP ───────────────────────────────────────────────────────────────

/**
 * Real client IP. Behind Cloudflare set CLIENT_IP_HEADER=cf-connecting-ip; only
 * trust a header your reverse proxy overwrites, otherwise it can be spoofed.
 */
export function getClientIp(headers: Headers): string {
  const name = (process.env.CLIENT_IP_HEADER || "x-forwarded-for").toLowerCase();
  const raw = headers.get(name) ?? headers.get("x-real-ip");
  const first = raw?.split(",")[0]?.trim();
  return first && first.length <= 64 ? first : "unknown";
}

export function getUserAgent(headers: Headers): string | null {
  return headers.get("user-agent")?.slice(0, 300) ?? null;
}

// ─── Same-origin (CSRF) check ────────────────────────────────────────────────

function originOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function allowedOrigins(headers: Headers): Set<string> {
  const set = new Set<string>();
  for (const candidate of [process.env.NEXT_PUBLIC_SITE_URL, process.env.BETTER_AUTH_URL]) {
    const o = originOf(candidate ?? null);
    if (o) set.add(o);
  }
  for (const extra of (process.env.TRUSTED_ORIGINS ?? "").split(",")) {
    const o = originOf(extra.trim() || null);
    if (o) set.add(o);
  }
  // The host the request actually reached (works for localhost and any proxy that forwards Host).
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (host) {
    const proto =
      headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    set.add(`${proto}://${host}`);
  }
  return set;
}

/**
 * Reject cross-site state-changing requests.
 *
 * - `strict` (cookie-authenticated admin calls): an Origin or Referer MUST be
 *   present and match.
 * - default (public forms, no cookies): only rejects when an Origin is present
 *   and does not match, so server-to-server callers and curl still work.
 */
export function assertSameOrigin(req: Request, mode: "strict" | "lenient" = "lenient"): void {
  const origin = originOf(req.headers.get("origin")) ?? originOf(req.headers.get("referer"));
  if (!origin) {
    if (mode === "strict") throw Errors.forbidden("Missing Origin header");
    return;
  }
  if (!allowedOrigins(req.headers).has(origin)) throw Errors.forbidden("Cross-origin request blocked");
}

// ─── Bodies with size caps ───────────────────────────────────────────────────

function declaredLength(req: Request): number | null {
  const raw = req.headers.get("content-length");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Parse a JSON body (max `maxBytes`, default 64 KB) and validate it with Zod. */
export async function readJson<S extends z.ZodType>(
  req: Request,
  schema: S,
  maxBytes = 64 * 1024,
): Promise<z.infer<S>> {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().includes("application/json")) {
    throw Errors.unsupportedMediaType("Content-Type must be application/json");
  }
  const length = declaredLength(req);
  if (length !== null && length > maxBytes) throw Errors.payloadTooLarge(maxBytes);

  const text = await req.text();
  if (Buffer.byteLength(text) > maxBytes) throw Errors.payloadTooLarge(maxBytes);

  let body: unknown;
  try {
    body = text.length ? JSON.parse(text) : {};
  } catch {
    throw Errors.badRequest("Body is not valid JSON");
  }
  return schema.parse(body);
}

/**
 * Parse a multipart body. `maxBytes` is the cap for the WHOLE request (file +
 * fields). A Content-Length is required so oversized uploads are refused before
 * they are buffered.
 */
export async function readMultipart(req: Request, maxBytes: number): Promise<FormData> {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().includes("multipart/form-data")) {
    throw Errors.unsupportedMediaType("Content-Type must be multipart/form-data");
  }
  const length = declaredLength(req);
  if (length === null) throw Errors.badRequest("Content-Length header is required");
  if (length > maxBytes) throw Errors.payloadTooLarge(maxBytes);

  try {
    return await req.formData();
  } catch {
    throw Errors.badRequest("Malformed multipart body");
  }
}

/** Read a string field from FormData (ignores File entries). */
export function formString(form: FormData, key: string): string | undefined {
  const v = form.get(key);
  return typeof v === "string" ? v : undefined;
}

/** Read a File field; returns null if missing or empty. */
export function formFile(form: FormData, key: string): File | null {
  const v = form.get(key);
  return v instanceof File && v.size > 0 ? v : null;
}

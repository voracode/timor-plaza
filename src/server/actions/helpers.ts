import "server-only";
import { headers } from "next/headers";
import { z } from "zod";
import { ApiError } from "@/lib/http/errors";
import { getClientIp, getUserAgent } from "@/lib/http/request";
import { enforceRateLimit, type RateLimitName } from "@/lib/rate-limit";
import type { RequestMeta } from "@/server/services/inquiries";

/** What every Server Action returns, so forms can render errors without exceptions. */
export type ActionState =
  | { ok: true }
  | { ok: false; error: string; fields?: Record<string, string[]>; retryAfterSec?: number };

export const initialActionState: ActionState = { ok: true };

/** Turn a FormData into a plain object (last value wins; Files are skipped). */
export function formToObject(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === "string") out[key] = value;
  return out;
}

/** IP + user agent of the current request (for rate limits and stored metadata). */
export async function requestMeta(): Promise<RequestMeta> {
  const h = await headers();
  return { ip: getClientIp(h), userAgent: getUserAgent(h) };
}

/** Apply a named rate limit to the caller of the current Server Action. */
export async function limitAction(name: RateLimitName): Promise<RequestMeta> {
  const meta = await requestMeta();
  enforceRateLimit(name, meta.ip);
  return meta;
}

/**
 * Run an action body and convert validation / API errors into an `ActionState`.
 * Unexpected errors are logged and returned as a generic message.
 */
export async function runAction(body: () => Promise<void>): Promise<ActionState> {
  try {
    await body();
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        ok: false,
        error: "Some fields are invalid",
        fields: z.flattenError(error).fieldErrors as Record<string, string[]>,
      };
    }
    if (error instanceof ApiError) {
      return {
        ok: false,
        error: error.message,
        fields: error.details.fields,
        retryAfterSec: error.details.retryAfterSec,
      };
    }
    console.error("[action] unexpected error:", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

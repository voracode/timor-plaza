import { Errors } from "@/lib/http/errors";

/**
 * Sliding-window rate limiter.
 *
 * The default store is in-process memory: correct for the single Next.js
 * container this project deploys as (Phase 5). If you ever scale to several
 * instances, implement `RateLimitStore` on top of Redis/Postgres and pass it to
 * `createRateLimiter` — nothing else changes.
 */

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the oldest hit leaves the window (only meaningful when !ok). */
  retryAfterSec: number;
}

export interface RateLimitStore {
  hit(key: string, limit: number, windowMs: number, now: number): RateLimitResult;
}

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly hits = new Map<string, number[]>();
  private sinceSweep = 0;

  constructor(private readonly maxKeys = 50_000) {}

  hit(key: string, limit: number, windowMs: number, now: number): RateLimitResult {
    const cutoff = now - windowMs;
    const recent = (this.hits.get(key) ?? []).filter((t) => t > cutoff);

    let result: RateLimitResult;
    if (recent.length >= limit) {
      const oldest = recent[0] ?? now;
      result = {
        ok: false,
        limit,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
      };
    } else {
      recent.push(now);
      result = { ok: true, limit, remaining: limit - recent.length, retryAfterSec: 0 };
    }

    this.hits.set(key, recent);
    if (++this.sinceSweep >= 500 || this.hits.size > this.maxKeys) this.sweep(now, windowMs);
    return result;
  }

  /** Drop keys that have no hits left in their window (bounded memory). */
  private sweep(now: number, windowMs: number): void {
    this.sinceSweep = 0;
    for (const [key, times] of this.hits) {
      const last = times[times.length - 1];
      if (last === undefined || last <= now - windowMs) this.hits.delete(key);
    }
    // Hard cap as a last resort against key-flooding.
    if (this.hits.size > this.maxKeys) {
      const excess = this.hits.size - this.maxKeys;
      let i = 0;
      for (const key of this.hits.keys()) {
        if (i++ >= excess) break;
        this.hits.delete(key);
      }
    }
  }
}

export function createRateLimiter(store: RateLimitStore = new MemoryRateLimitStore()) {
  return {
    check(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
      return store.hit(key, limit, windowMs, now);
    },
  };
}

// One limiter per process, shared across hot reloads in dev.
const globalForLimiter = globalThis as unknown as {
  __tpRateLimiter?: ReturnType<typeof createRateLimiter>;
};
export const rateLimiter = (globalForLimiter.__tpRateLimiter ??= createRateLimiter());

/** Per-endpoint budgets (per client IP). */
export const RATE_LIMITS = {
  contact: { limit: 5, windowMs: 10 * 60_000 },
  leasing: { limit: 5, windowMs: 10 * 60_000 },
  inquiry: { limit: 8, windowMs: 10 * 60_000 },
  // Generous on purpose: many people in Dili share one mobile-carrier IP, and
  // an applicant fixing validation errors re-submits the same form.
  careers: { limit: 10, windowMs: 60 * 60_000 },
  newsletter: { limit: 5, windowMs: 60 * 60_000 },
  search: { limit: 60, windowMs: 60_000 },
  files: { limit: 120, windowMs: 60_000 },
  adminUpload: { limit: 60, windowMs: 60_000 },
  adminWrite: { limit: 120, windowMs: 60_000 },
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;

/** Throws a 429 ApiError (with Retry-After) when `ip` exceeded the named budget. */
export function enforceRateLimit(name: RateLimitName, ip: string, scope = ""): RateLimitResult {
  const { limit, windowMs } = RATE_LIMITS[name];
  const result = rateLimiter.check(`${name}:${scope}:${ip}`, limit, windowMs);
  if (!result.ok) throw Errors.tooManyRequests(result.retryAfterSec);
  return result;
}

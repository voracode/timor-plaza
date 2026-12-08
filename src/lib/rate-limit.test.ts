import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "@/lib/http/errors";
import { MemoryRateLimitStore, createRateLimiter, enforceRateLimit } from "./rate-limit";

describe("sliding-window rate limiter", () => {
  it("allows up to the limit, then blocks with a retry hint", () => {
    const limiter = createRateLimiter();
    const t = 1_000_000;
    for (let i = 1; i <= 3; i++) {
      const r = limiter.check("k", 3, 60_000, t + i);
      assert.equal(r.ok, true);
      assert.equal(r.remaining, 3 - i);
    }
    const blocked = limiter.check("k", 3, 60_000, t + 10_000);
    assert.equal(blocked.ok, false);
    assert.equal(blocked.remaining, 0);
    // oldest hit was at t+1, so it frees up ~50 s later
    assert.ok(blocked.retryAfterSec >= 49 && blocked.retryAfterSec <= 51, String(blocked.retryAfterSec));
  });

  it("frees capacity as hits slide out of the window", () => {
    const limiter = createRateLimiter();
    limiter.check("k", 2, 1_000, 0);
    limiter.check("k", 2, 1_000, 100);
    assert.equal(limiter.check("k", 2, 1_000, 500).ok, false);
    assert.equal(limiter.check("k", 2, 1_000, 1_050).ok, true); // first hit expired
    assert.equal(limiter.check("k", 2, 1_000, 1_060).ok, false);
  });

  it("does not count blocked attempts against the caller", () => {
    const limiter = createRateLimiter();
    limiter.check("k", 1, 1_000, 0);
    for (let i = 1; i < 50; i++) limiter.check("k", 1, 1_000, i); // hammering while blocked
    assert.equal(limiter.check("k", 1, 1_000, 1_001).ok, true);
  });

  it("keeps keys independent", () => {
    const limiter = createRateLimiter();
    limiter.check("a", 1, 1_000, 0);
    assert.equal(limiter.check("a", 1, 1_000, 1).ok, false);
    assert.equal(limiter.check("b", 1, 1_000, 1).ok, true);
  });

  it("bounds memory under key flooding", () => {
    const store = new MemoryRateLimitStore(100);
    for (let i = 0; i < 1_000; i++) store.hit(`ip-${i}`, 5, 60_000, i);
    const size = (store as unknown as { hits: Map<string, number[]> }).hits.size;
    assert.ok(size <= 600, `store grew to ${size} keys`); // swept at most every 500 hits
  });
});

describe("enforceRateLimit", () => {
  it("throws a 429 ApiError with Retry-After after the budget is spent", () => {
    const ip = `test-${Math.random()}`;
    for (let i = 0; i < 5; i++) enforceRateLimit("contact", ip);
    assert.throws(
      () => enforceRateLimit("contact", ip),
      (err: unknown) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 429);
        assert.equal(err.code, "RATE_LIMITED");
        assert.ok((err.details.retryAfterSec ?? 0) > 0);
        return true;
      },
    );
  });

  it("budgets are per endpoint and per scope", () => {
    const ip = `test-${Math.random()}`;
    for (let i = 0; i < 5; i++) enforceRateLimit("contact", ip);
    assert.doesNotThrow(() => enforceRateLimit("leasing", ip));
    assert.doesNotThrow(() => enforceRateLimit("contact", ip, "other-scope"));
  });
});

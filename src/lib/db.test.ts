import assert from "node:assert/strict";
import { describe, it } from "node:test";

/**
 * Regression test: in production `getDb()` once created a NEW client (and a new
 * connection pool) on every call, which exhausted PostgreSQL connections.
 * The client is constructed lazily, so no database is needed here.
 */
describe("getDb", () => {
  it("returns the same client on every call, even in production", async () => {
    process.env.DATABASE_URL = "postgresql://user:pass@127.0.0.1:1/none";
    (process.env as Record<string, string>).NODE_ENV = "production";

    const { getDb } = await import("./db");
    const first = getDb();
    for (let i = 0; i < 25; i++) assert.equal(getDb(), first);
  });

  it("shares the client across separate module instances (route bundles)", async () => {
    // A query string makes the loader evaluate the module a second time, like a separate route bundle.
    const load = async (tag: string) => (await import(`./db?instance=${tag}`)).getDb();
    assert.equal(await load("a"), await load("b"));
  });
});

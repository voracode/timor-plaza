import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { REDACTED, changedFields, redact } from "./audit-redact";

describe("redact", () => {
  it("masks secrets at any depth, case-insensitively", () => {
    const out = redact({
      email: "a@b.co",
      password: "hunter2",
      nested: { accessToken: "x", Authorization: "Bearer y", keep: 1 },
      backupCodes: ["a", "b"],
      twoFactorSecret: "s",
    }) as Record<string, unknown>;

    assert.equal(out.email, "a@b.co");
    assert.equal(out.password, REDACTED);
    assert.equal(out.backupCodes, REDACTED);
    assert.equal(out.twoFactorSecret, REDACTED);
    assert.deepEqual(out.nested, { accessToken: REDACTED, Authorization: REDACTED, keep: 1 });
  });

  it("makes dates, bigint and Decimal-likes JSON-safe", () => {
    const decimalLike = { toJSON: () => "10.00" };
    const out = redact({
      at: new Date("2026-12-08T08:00:00Z"),
      big: 10n,
      price: decimalLike,
      nothing: undefined,
    }) as Record<string, unknown>;
    assert.equal(out.at, "2026-12-08T08:00:00.000Z");
    assert.equal(out.big, "10");
    assert.equal(out.price, "10.00");
    assert.equal(out.nothing, null);
    assert.doesNotThrow(() => JSON.stringify(out));
  });

  it("bounds size, depth and cycles", () => {
    const long = redact("x".repeat(5000)) as string;
    assert.ok(long.length < 2100 && long.includes("truncated 3000 chars"));

    const cyclic: Record<string, unknown> = { name: "a" };
    cyclic.self = cyclic;
    assert.equal((redact(cyclic) as Record<string, unknown>).self, "[circular]");

    let deep: unknown = "leaf";
    for (let i = 0; i < 12; i++) deep = { child: deep };
    assert.match(JSON.stringify(redact(deep)), /max depth/);

    const arr = redact(Array.from({ length: 80 }, (_, i) => i)) as unknown[];
    assert.equal(arr.length, 51);
    assert.equal(arr[50], "[+30 more]");
  });

  it("never throws on binary data", () => {
    assert.equal(redact(Buffer.from("abc")), "[binary 3 bytes]");
  });
});

describe("changedFields", () => {
  it("keeps only the fields that changed and ignores timestamps", () => {
    const changes = changedFields(
      { name: "Nike", isFeatured: false, phone: null, updatedAt: new Date(1) },
      { name: "Nike", isFeatured: true, phone: "+670 1234567", updatedAt: new Date(2) },
    );
    assert.deepEqual(changes, {
      before: { isFeatured: false, phone: null },
      after: { isFeatured: true, phone: "+670 1234567" },
    });
  });

  it("ignores relations that only one side loaded (include noise)", () => {
    const before = { name: "Nike", isFeatured: false, categoryId: "c1" };
    const after = { name: "Nike", isFeatured: true, categoryId: "c1", category: { id: "c1", nameEn: "Fashion" }, _count: { x: 1 } };
    assert.deepEqual(changedFields(before, after), { before: { isFeatured: false }, after: { isFeatured: true } });
  });

  it("still records a field that was set to null or cleared", () => {
    assert.deepEqual(changedFields({ phone: "+670 1234567" }, { phone: null }), {
      before: { phone: "+670 1234567" },
      after: { phone: null },
    });
  });

  it("returns null when nothing changed", () => {
    assert.equal(changedFields({ a: 1, updatedAt: 1 }, { a: 1, updatedAt: 2 }), null);
  });

  it("never leaks a changed secret", () => {
    const changes = changedFields({ role: "A", password: "old" }, { role: "B", password: "new" });
    assert.deepEqual(changes?.before, { role: "A" });
    assert.deepEqual(changes?.after, { role: "B" });
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { signToken, verifyToken } from "./signed-token";

const SECRET = "x".repeat(40);

describe("signed tokens", () => {
  it("round-trips a payload", () => {
    const token = signToken("person@example.com", SECRET);
    assert.equal(verifyToken(token, SECRET), "person@example.com");
  });

  it("rejects a wrong secret", () => {
    assert.equal(verifyToken(signToken("a@b.co", SECRET), "y".repeat(40)), null);
  });

  it("rejects a tampered payload or signature", () => {
    const [payload, expiry, sig] = signToken("a@b.co", SECRET).split(".") as [string, string, string];
    const forged = Buffer.from("admin@b.co").toString("base64url");
    assert.equal(verifyToken(`${forged}.${expiry}.${sig}`, SECRET), null);
    assert.equal(verifyToken(`${payload}.${expiry}.${sig.slice(0, -2)}AA`, SECRET), null);
    assert.equal(verifyToken(`${payload}.${expiry}`, SECRET), null);
    assert.equal(verifyToken("garbage", SECRET), null);
  });

  it("honours expiry, and 'never' when no ttl is given", () => {
    const now = 1_000_000;
    const short = signToken("a@b.co", SECRET, 60_000, now);
    assert.equal(verifyToken(short, SECRET, now + 59_000), "a@b.co");
    assert.equal(verifyToken(short, SECRET, now + 61_000), null);

    const forever = signToken("a@b.co", SECRET, undefined, now);
    assert.equal(verifyToken(forever, SECRET, now + 10 ** 12), "a@b.co");
  });

  it("cannot extend its own expiry by editing the timestamp", () => {
    const now = 1_000_000;
    const [payload, , sig] = signToken("a@b.co", SECRET, 1_000, now).split(".") as [string, string, string];
    assert.equal(verifyToken(`${payload}.0.${sig}`, SECRET, now + 5_000), null);
  });
});

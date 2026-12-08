import assert from "node:assert/strict";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { LocalStorage } from "./local";
import { assertSafeKey, contentTypeForKey } from "./types";

describe("LocalStorage", () => {
  let dir: string;
  let storage: LocalStorage;

  before(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "tp-storage-"));
    storage = new LocalStorage(dir);
  });
  after(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("stores, reads back and deletes an object", async () => {
    const body = Buffer.from("hello");
    const stored = await storage.put({ bucket: "public", key: "tenants/logos/a-1.png", body, contentType: "image/png" });
    assert.deepEqual(stored, { bucket: "public", key: "tenants/logos/a-1.png", size: 5, contentType: "image/png" });

    const got = await storage.get("public", "tenants/logos/a-1.png");
    assert.equal(got?.body.toString(), "hello");
    assert.equal(got?.contentType, "image/png");

    await storage.delete("public", "tenants/logos/a-1.png");
    assert.equal(await storage.get("public", "tenants/logos/a-1.png"), null);
    await storage.delete("public", "tenants/logos/a-1.png"); // deleting twice is fine
  });

  it("keeps public and private buckets in separate directories", async () => {
    await storage.put({ bucket: "private", key: "resumes/2026/x.pdf", body: Buffer.from("cv"), contentType: "application/pdf" });
    assert.equal(await storage.get("public", "resumes/2026/x.pdf"), null);
    assert.ok((await stat(path.join(dir, "private", "resumes", "2026", "x.pdf"))).isFile());
  });

  it("never overwrites an existing key", async () => {
    const input = { bucket: "public" as const, key: "u/once.png", body: Buffer.from("1"), contentType: "image/png" };
    await storage.put(input);
    await assert.rejects(storage.put({ ...input, body: Buffer.from("2") }), /EEXIST/);
    assert.equal((await storage.get("public", "u/once.png"))?.body.toString(), "1");
  });

  it("blocks path traversal and other unsafe keys", async () => {
    for (const key of ["../secret.txt", "a/../../etc/passwd", "/abs.png", "a//b.png", "a/./b.png", "a\\b.png", ".hidden", "", "x".repeat(201)]) {
      await assert.rejects(storage.get("public", key), /Unsafe storage key/, JSON.stringify(key));
      await assert.rejects(
        storage.put({ bucket: "public", key, body: Buffer.from("x"), contentType: "image/png" }),
        /Unsafe storage key/,
      );
    }
  });

  it("builds public URLs only for safe keys", () => {
    assert.equal(storage.publicUrl("tenants/logos/a.png"), "/api/files/public/tenants/logos/a.png");
    assert.throws(() => storage.publicUrl("../x"), /Unsafe storage key/);
  });
});

describe("storage keys", () => {
  it("accepts server-generated keys", () => {
    assert.doesNotThrow(() => assertSafeKey("tenants/logos/burger-king-9f3a1c7e2b40.svg"));
    assert.doesNotThrow(() => assertSafeKey("resumes/2026/0a1b2c.pdf"));
  });

  it("maps extensions to content types", () => {
    assert.equal(contentTypeForKey("a/b.svg"), "image/svg+xml");
    assert.equal(contentTypeForKey("a/b.PDF"), "application/pdf");
    assert.equal(contentTypeForKey("a/b.exe"), "application/octet-stream");
  });
});

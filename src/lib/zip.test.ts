import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { strToU8, zipSync } from "fflate";
import { ZipLimitError, readLogoZip } from "./zip";

const limits = { maxEntries: 5, maxEntryBytes: 100, maxTotalBytes: 250 };
const zip = (files: Record<string, Uint8Array>) => zipSync(files);

describe("readLogoZip", () => {
  it("extracts files by name and ignores directory paths", () => {
    const { entries, skipped } = readLogoZip(zip({ "logos/burger-king.svg": strToU8("<svg/>"), "nike.png": strToU8("png") }), limits);
    assert.deepEqual(entries.map((e) => e.name).sort(), ["burger-king.svg", "nike.png"]);
    assert.equal(skipped.length, 0);
  });

  it("strips path traversal from names", () => {
    const { entries } = readLogoZip(zip({ "../../etc/passwd.png": strToU8("x") }), limits);
    assert.deepEqual(entries.map((e) => e.name), ["passwd.png"]);
  });

  it("skips macOS metadata and hidden files", () => {
    const { entries, skipped } = readLogoZip(
      zip({ "__MACOSX/._a.png": strToU8("x"), ".DS_Store": strToU8("x"), "a.png": strToU8("ok") }),
      limits,
    );
    assert.deepEqual(entries.map((e) => e.name), ["a.png"]);
    assert.equal(skipped.length, 2);
  });

  it("skips (without inflating) entries over the per-file limit", () => {
    const { entries, skipped } = readLogoZip(zip({ "big.png": new Uint8Array(500), "ok.png": strToU8("ok") }), limits);
    assert.deepEqual(entries.map((e) => e.name), ["ok.png"]);
    assert.match(skipped[0]!.reason, /larger/);
  });

  it("rejects archives with too many entries", () => {
    const many = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`f${i}.png`, strToU8("x")]));
    assert.throws(() => readLogoZip(zip(many), limits), ZipLimitError);
  });

  it("rejects archives whose total extracted size is too large (zip bomb shape)", () => {
    const bomb = Object.fromEntries(Array.from({ length: 4 }, (_, i) => [`f${i}.png`, new Uint8Array(90)]));
    assert.throws(() => readLogoZip(zip(bomb), limits), /too large/);
  });

  it("rejects non-ZIP input", () => {
    assert.throws(() => readLogoZip(strToU8("this is not a zip file at all"), limits), /not a valid ZIP/);
  });
});

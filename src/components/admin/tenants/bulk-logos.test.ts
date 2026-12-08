import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chunkBySize, classifySkip, isAcceptedLogoFile, rowsFromReport } from "./bulk-logos";

describe("bulk logo helpers", () => {
  it("accepts images and zips only", () => {
    assert.equal(isAcceptedLogoFile("burger-king.SVG"), true);
    assert.equal(isAcceptedLogoFile("logos.zip"), true);
    assert.equal(isAcceptedLogoFile("notes.pdf"), false);
    assert.equal(isAcceptedLogoFile("noextension"), false);
  });

  it("splits uploads by size and count", () => {
    const files = [{ size: 30 }, { size: 30 }, { size: 5 }, { size: 5 }];
    assert.deepEqual(chunkBySize(files, 40, 10).map((b) => b.length), [1, 3]);
    assert.deepEqual(chunkBySize(files, 1000, 2).map((b) => b.length), [2, 2]);
    assert.deepEqual(chunkBySize([{ size: 99 }], 40, 10).map((b) => b.length), [1]);
    assert.deepEqual(chunkBySize([], 40, 10), []);
  });

  it("classifies skipped files", () => {
    assert.equal(classifySkip("no tenant with this slug"), "unmatched");
    assert.equal(classifySkip("another file already matched kfc"), "rejected");
    assert.equal(classifySkip("File content is not a valid image"), "rejected");
  });

  it("turns a report into rows", () => {
    const rows = rowsFromReport(
      { updated: [{ file: "kfc.png", tenant: "KFC", slug: "kfc", url: "/x.png" }], skipped: [{ file: "zzz.png", reason: "no tenant with this slug" }] },
      0,
    );
    assert.deepEqual(rows.map((r) => r.status), ["replaced", "unmatched"]);
    assert.equal(new Set(rows.map((r) => r.key)).size, 2);
  });
});

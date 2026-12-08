import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countByStatus, diffJson, flattenJson, formatJsonValue } from "./json-diff";

describe("flattenJson", () => {
  it("walks nested objects but keeps arrays and empty objects whole", () => {
    const flat = flattenJson({ a: 1, b: { c: "x", d: [1, 2] }, e: {} });
    assert.deepEqual([...flat], [
      ["a", 1],
      ["b.c", "x"],
      ["b.d", [1, 2]],
      ["e", {}],
    ]);
  });

  it("treats a missing or null root as nothing recorded, and keeps primitive roots", () => {
    assert.equal(flattenJson(undefined).size, 0);
    assert.equal(flattenJson(null).size, 0);
    assert.deepEqual([...flattenJson("x")], [["(value)", "x"]]);
  });
});

describe("diffJson", () => {
  it("marks changed, added, removed and unchanged leaves", () => {
    const rows = diffJson({ role: "A", gone: 1, keep: true }, { role: "B", fresh: 2, keep: true });
    const byPath = Object.fromEntries(rows.map((r) => [r.path, r.status]));
    assert.deepEqual(byPath, { role: "changed", gone: "removed", keep: "same", fresh: "added" });
  });

  it("compares nested setting values per field", () => {
    const rows = diffJson({ value: { phone: "1", whatsapp: "2" } }, { value: { phone: "9", whatsapp: "2" } });
    assert.deepEqual(
      rows.map((r) => [r.path, r.status]),
      [
        ["value.phone", "changed"],
        ["value.whatsapp", "same"],
      ],
    );
    assert.deepEqual(countByStatus(rows), { added: 0, removed: 0, changed: 1, same: 1 });
  });

  it("treats a CREATE (no before) as all added and a DELETE as all removed", () => {
    assert.ok(diffJson(null, { a: 1, b: 2 }).every((r) => r.status === "added"));
    assert.ok(diffJson({ a: 1 }, undefined).every((r) => r.status === "removed"));
  });

  it("detects a changed array", () => {
    assert.equal(diffJson({ a: [1, 2] }, { a: [1, 3] })[0]!.status, "changed");
    assert.equal(diffJson({ a: [1, 2] }, { a: [1, 2] })[0]!.status, "same");
  });
});

describe("formatJsonValue", () => {
  it("quotes strings and prints structures", () => {
    assert.equal(formatJsonValue("hi"), '"hi"');
    assert.equal(formatJsonValue(null), "null");
    assert.equal(formatJsonValue(false), "false");
    assert.equal(formatJsonValue(undefined), "");
    assert.equal(formatJsonValue([1]), "[\n  1\n]");
  });
});

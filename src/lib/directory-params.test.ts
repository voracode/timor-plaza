import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_PARAMS, directoryHref, hasActiveFilters, parseDirectoryParams } from "./directory-params";

describe("parseDirectoryParams", () => {
  it("defaults everything for an empty query", () => {
    assert.deepEqual(parseDirectoryParams({}), DEFAULT_PARAMS);
  });

  it("accepts valid values", () => {
    assert.deepEqual(
      parseDirectoryParams({ group: "dining", q: "  burger   king ", category: "cafes-bakery", building: "TIMOR_PLAZA_MALL", floor: "l1", page: "3" }),
      { group: "dining", q: "burger king", category: "cafes-bakery", building: "TIMOR_PLAZA_MALL", floor: "L1", page: 3 },
    );
  });

  it("rejects hostile or malformed input instead of passing it on", () => {
    const p = parseDirectoryParams({
      group: "admin",
      category: "../../etc/passwd",
      building: "DROP TABLE",
      floor: "L1; --",
      page: "-4",
      q: "x".repeat(500),
    });
    assert.equal(p.group, "all");
    assert.equal(p.category, "");
    assert.equal(p.building, "");
    assert.equal(p.floor, "");
    assert.equal(p.page, 1);
    assert.equal(p.q.length, 60);
  });

  it("ignores a floor without a building and repeated parameters", () => {
    assert.equal(parseDirectoryParams({ floor: "L1" }).floor, "");
    assert.equal(parseDirectoryParams({ group: ["dining", "stores"] }).group, "dining");
    assert.equal(parseDirectoryParams({ page: "2.5" }).page, 1);
    assert.equal(parseDirectoryParams({ page: "99999" }).page, 1);
  });
});

describe("directoryHref", () => {
  const base = "/stores";

  it("omits defaults", () => {
    assert.equal(directoryHref(base, DEFAULT_PARAMS), "/stores");
    assert.equal(directoryHref(base, DEFAULT_PARAMS, { group: "dining" }), "/stores?group=dining");
  });

  it("resets the page when a filter changes, but not when only the page changes", () => {
    const current = { ...DEFAULT_PARAMS, group: "dining" as const, page: 3 };
    assert.equal(directoryHref(base, current, { category: "cafes-bakery" }), "/stores?group=dining&category=cafes-bakery");
    assert.equal(directoryHref(base, current, { page: 4 }), "/stores?group=dining&page=4");
  });

  it("clears the floor when the building changes or is removed", () => {
    const current = { ...DEFAULT_PARAMS, building: "TIMOR_PLAZA_MALL" as const, floor: "L1" };
    assert.equal(directoryHref(base, current, { building: "CBD_10" }), "/stores?building=CBD_10");
    assert.equal(directoryHref(base, current, { building: "" }), "/stores");
    assert.equal(directoryHref(base, current, { floor: "L2" }), "/stores?building=TIMOR_PLAZA_MALL&floor=L2");
  });

  it("encodes the search text", () => {
    assert.equal(directoryHref(base, DEFAULT_PARAMS, { q: "c.e. king & co" }), "/stores?q=c.e.+king+%26+co");
  });

  it("round-trips through parseDirectoryParams", () => {
    const current = parseDirectoryParams({ group: "stores", q: "nike", building: "CBD_2", floor: "GF", page: "2" });
    const href = directoryHref(base, current);
    const query = Object.fromEntries(new URL(href, "http://x").searchParams);
    assert.deepEqual(parseDirectoryParams(query), current);
  });
});

describe("hasActiveFilters", () => {
  it("is false only for the default view", () => {
    assert.equal(hasActiveFilters(DEFAULT_PARAMS), false);
    assert.equal(hasActiveFilters({ ...DEFAULT_PARAMS, page: 3 }), false);
    assert.equal(hasActiveFilters({ ...DEFAULT_PARAMS, q: "a" }), true);
    assert.equal(hasActiveFilters({ ...DEFAULT_PARAMS, group: "dining" }), true);
  });
});

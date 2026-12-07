import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { slugify } from "./slug";

describe("slugify", () => {
  it("strips diacritics", () => {
    assert.equal(slugify("Wärtsilä"), "wartsila");
    assert.equal(slugify("Banco Nacional de Comércio de Timor-Leste"), "banco-nacional-de-comercio-de-timor-leste");
  });

  it("handles punctuation and ampersands", () => {
    assert.equal(slugify("C.E. King & Co."), "c-e-king-and-co");
    assert.equal(slugify("Heineken Timor, S.A."), "heineken-timor-s-a");
    assert.equal(slugify("  --Timor GAP E.P.--  "), "timor-gap-e-p");
  });
});

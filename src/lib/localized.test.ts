import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localize, pickLocalized } from "./localized";

describe("pickLocalized", () => {
  const fields = { En: "Market", Tet: "Merkadu", Pt: null, Id: "  " };

  it("returns the requested language when it exists", () => {
    assert.equal(pickLocalized("tet", fields), "Merkadu");
    assert.equal(pickLocalized("en", fields), "Market");
  });

  it("falls back to English for missing or blank translations", () => {
    assert.equal(pickLocalized("pt", fields), "Market");
    assert.equal(pickLocalized("id", fields), "Market");
  });

  it("treats unknown locales as English and returns null when nothing is set", () => {
    assert.equal(pickLocalized("xx", fields), "Market");
    assert.equal(pickLocalized("en", {}), null);
  });
});

describe("localize", () => {
  it("reads <base>En/Tet/Pt/Id columns from a row", () => {
    const row = { titleEn: "Night Market", titlePt: "Mercado Noturno", other: 1 };
    assert.equal(localize("title", row, "pt"), "Mercado Noturno");
    assert.equal(localize("title", row, "id"), "Night Market");
    assert.equal(localize("summary", row, "en"), null);
  });
});

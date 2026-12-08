import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { csvCell, toCsv } from "./csv";

const BOM = String.fromCharCode(0xfeff);

describe("csvCell", () => {
  it("quotes commas, quotes and newlines", () => {
    assert.equal(csvCell("a,b"), '"a,b"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell("line1\nline2"), '"line1\nline2"');
    assert.equal(csvCell("plain"), "plain");
  });

  it("renders null, dates and objects predictably", () => {
    assert.equal(csvCell(null), "");
    assert.equal(csvCell(undefined), "");
    assert.equal(csvCell(new Date("2026-12-08T08:00:00Z")), "2026-12-08T08:00:00.000Z");
    assert.equal(csvCell({ a: 1 }), '"{""a"":1}"');
    assert.equal(csvCell(42), "42");
  });

  for (const payload of ["=HYPERLINK(\"http://evil\",\"x\")", "+1+1", "-2+3", "@SUM(A1)", "\t=1+1", "\r=1+1"]) {
    it(`neutralises formula injection: ${JSON.stringify(payload)}`, () => {
      const cell = csvCell(payload);
      assert.match(cell.replace(/^"/, ""), /^'/);
    });
  }

  it("does not touch ordinary text that merely contains = or -", () => {
    assert.equal(csvCell("a=b"), "a=b");
    assert.equal(csvCell("well-known"), "well-known");
  });
});

describe("toCsv", () => {
  it("emits a BOM, a header and CRLF rows", () => {
    const out = toCsv(["name", "email"], [["Ana", "ana@example.com"], ["=cmd", "x,y"]]);
    assert.equal(out, `${BOM}name,email\r\nAna,ana@example.com\r\n'=cmd,"x,y"\r\n`);
  });
});

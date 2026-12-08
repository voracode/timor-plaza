import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { jsonLdString } from "./json-ld";

describe("jsonLdString", () => {
  it("cannot be broken out of a <script> tag", () => {
    const out = jsonLdString({ name: "</script><script>alert(1)</script>" });
    assert.ok(!out.includes("</script"));
    assert.ok(!out.includes("<"));
    assert.deepEqual(JSON.parse(out), { name: "</script><script>alert(1)</script>" }); // still the same data
  });

  it("escapes line and paragraph separators", () => {
    const text = `a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c`;
    const out = jsonLdString({ text });
    assert.ok(!out.includes(String.fromCharCode(0x2028)));
    assert.ok(!out.includes(String.fromCharCode(0x2029)));
    assert.equal((JSON.parse(out) as { text: string }).text, text);
  });

  it("leaves normal data untouched", () => {
    assert.equal(jsonLdString({ a: 1, b: "Wärtsilä" }), '{"a":1,"b":"Wärtsilä"}');
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cleanLine,
  cleanMultiline,
  escapeHtml,
  escapeLike,
  normalizeEmail,
  sanitizeRichText,
  stripHtml,
} from "./sanitize";

// Invisible characters are built from code points so they survive any editor/formatter.
const ZWSP = String.fromCharCode(0x200b);
const RLO = String.fromCharCode(0x202e);

describe("text cleaning", () => {
  it("cleanLine removes control and invisible characters and squeezes whitespace", () => {
    assert.equal(cleanLine("  Hello\u0000" + ZWSP + "   world\n\tagain  "), "Hello world again");
    assert.equal(cleanLine("evil" + RLO + "exe.pdf"), "evilexe.pdf"); // bidi override stripped
  });

  it("cleanLine normalises Unicode (NFC) so lookalikes compare equal", () => {
    const decomposed = "Caf" + String.fromCharCode(0x65, 0x301); // "e" + combining acute
    const composed = "Caf" + String.fromCharCode(0xe9); // single "é"
    assert.notEqual(decomposed, composed); // really different before cleaning
    assert.equal(cleanLine(decomposed), composed);
  });

  it("cleanMultiline keeps paragraphs but trims excess blank lines", () => {
    assert.equal(cleanMultiline("a  \r\n\r\n\r\n\r\nb\u0007"), "a\n\nb");
  });

  it("normalizeEmail lower-cases and trims", () => {
    assert.equal(normalizeEmail("  Person@Example.COM "), "person@example.com");
  });

  it("escapeLike neutralises LIKE wildcards", () => {
    assert.equal(escapeLike("100%_off\\"), "100\\%\\_off\\\\");
  });
});

describe("HTML safety", () => {
  it("escapeHtml makes user text inert inside an email body", () => {
    assert.equal(
      escapeHtml(`<img src=x onerror="alert('1')"> & more`),
      "&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt; &amp; more",
    );
  });

  it("stripHtml leaves only text", () => {
    assert.equal(stripHtml("<p>Hi <b>there</b><script>x()</script></p>"), "Hi there");
  });

  it("sanitizeRichText keeps basic formatting", () => {
    const out = sanitizeRichText("<h2>Title</h2><p>Some <strong>bold</strong> and <em>italic</em></p><ul><li>One</li></ul>");
    assert.equal(out, "<h2>Title</h2><p>Some <strong>bold</strong> and <em>italic</em></p><ul><li>One</li></ul>");
  });

  const attacks: [string, string][] = [
    ["script tag", "<p>a</p><script>alert(1)</script>"],
    ["inline event handler", '<p onclick="alert(1)">a</p>'],
    ["img onerror", '<img src="x" onerror="alert(1)">'],
    ["javascript: link", '<a href="javascript:alert(1)">x</a>'],
    ["data: link", '<a href="data:text/html;base64,PHNjcmlwdD4=">x</a>'],
    ["iframe", '<iframe src="https://evil.example"></iframe>'],
    ["style tag", "<style>body{display:none}</style><p>a</p>"],
    ["svg payload", '<svg onload="alert(1)"><circle/></svg>'],
  ];
  for (const [label, html] of attacks) {
    it(`sanitizeRichText strips ${label}`, () => {
      const out = sanitizeRichText(html);
      assert.doesNotMatch(out, /<script|onerror|onclick|onload|javascript:|data:|<iframe|<style|<svg|<img/i, out);
    });
  }

  it("forces safe attributes on external links", () => {
    const out = sanitizeRichText('<a href="https://example.com" target="_self" rel="opener">x</a>');
    assert.match(out, /href="https:\/\/example\.com"/);
    assert.match(out, /rel="noopener noreferrer nofollow"/);
    assert.match(out, /target="_blank"/);
  });

  it("keeps mailto: and tel: links", () => {
    const out = sanitizeRichText('<a href="mailto:hr@timorplaza.com">hr</a> <a href="tel:+6703316688">call</a>');
    assert.match(out, /href="mailto:hr@timorplaza\.com"/);
    assert.match(out, /href="tel:\+6703316688"/);
  });
});

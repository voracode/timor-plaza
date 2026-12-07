import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { locales } from "./routing";

type Tree = { [key: string]: string | Tree };

function load(locale: string): Tree {
  const file = path.join(process.cwd(), "messages", `${locale}.json`);
  return JSON.parse(readFileSync(file, "utf8")) as Tree;
}

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(full, value);
    else for (const [k, v] of flatten(value, full)) out.set(k, v);
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("message catalogs", () => {
  const en = flatten(load("en"));

  for (const locale of locales.filter((l) => l !== "en")) {
    const messages = flatten(load(locale));

    it(`${locale} has exactly the same keys as en`, () => {
      assert.deepEqual([...messages.keys()].sort(), [...en.keys()].sort());
    });

    it(`${locale} has no empty strings and keeps the same {placeholders}`, () => {
      for (const [key, value] of messages) {
        assert.notEqual(value.trim(), "", `${locale}:${key} is empty`);
        assert.deepEqual(placeholders(value), placeholders(en.get(key)!), `${locale}:${key} placeholders differ`);
      }
    });
  }

  it("contains the mandatory legacy-copy fixes", () => {
    assert.equal(en.get("Contact.fasterResponse"), "For a faster response, connect with us directly:");
    assert.equal(en.get("News.title"), "Plaza News & Announcements");
  });
});

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { MESSAGE_FILES } from "./request";
import { locales } from "./routing";

type Tree = { [key: string]: string | Tree };

const MESSAGES_DIR = path.join(process.cwd(), "messages");

/** Merge messages/<locale>/*.json exactly like the runtime loader does. */
function load(locale: string): Tree {
  const merged: Tree = {};
  for (const file of MESSAGE_FILES) {
    const part = JSON.parse(readFileSync(path.join(MESSAGES_DIR, locale, `${file}.json`), "utf8")) as Tree;
    for (const key of Object.keys(part)) {
      assert.ok(!(key in merged), `top-level namespace "${key}" is defined twice (${locale}/${file}.json)`);
    }
    Object.assign(merged, part);
  }
  return merged;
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

/** ICU argument names: {name}, {name, plural, …}; the `#` and nested branches are ignored. */
const args = (s: string) => [...s.matchAll(/\{\s*(\w+)\s*(?=[,}])/g)].map((m) => m[1]).sort();

describe("message catalogs", () => {
  const en = flatten(load("en"));

  it("every locale folder has exactly the expected files", () => {
    for (const locale of locales) {
      const files = readdirSync(path.join(MESSAGES_DIR, locale)).sort();
      assert.deepEqual(files, MESSAGE_FILES.map((f) => `${f}.json`).sort(), locale);
    }
  });

  for (const locale of locales.filter((l) => l !== "en")) {
    const messages = flatten(load(locale));

    it(`${locale} has exactly the same keys as en`, () => {
      const missing = [...en.keys()].filter((k) => !messages.has(k));
      const extra = [...messages.keys()].filter((k) => !en.has(k));
      assert.deepEqual({ missing, extra }, { missing: [], extra: [] });
    });

    it(`${locale} has no empty strings and keeps the same ICU arguments`, () => {
      for (const [key, value] of messages) {
        assert.notEqual(value.trim(), "", `${locale}:${key} is empty`);
        assert.deepEqual(args(value), args(en.get(key)!), `${locale}:${key} arguments differ`);
      }
    });
  }

  it("contains the mandatory legacy-copy fixes", () => {
    assert.equal(en.get("Contact.fasterResponse"), "For a faster response, connect with us directly:");
    assert.equal(en.get("News.title"), "Plaza News & Announcements");
  });

  it("the About copy uses present tense for CBD 10 (no stale future-tense claim)", () => {
    const cbd = en.get("About.timeline.cbd.body")!;
    assert.match(cbd, /CBD 10 is complete/);
    assert.doesNotMatch(cbd, /will be|2023/);
  });
});

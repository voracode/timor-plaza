/**
 * Quick catalog check for one or more locales, without the rest of the app:
 *
 *   npx tsx scripts/check-messages.ts th ja
 *
 * Verifies messages/<locale>/{core,home,happenings,about}.json against English:
 * same files, same keys (no missing, no extra), no empty strings, same ICU argument
 * names (e.g. {count}, {day}), and that the JSON parses. Exits 1 on any problem.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

type Tree = { [key: string]: string | Tree };
const FILES = ["core", "home", "happenings", "about"] as const;
const DIR = path.join(process.cwd(), "messages");

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(full, value);
    else for (const [k, v] of flatten(value, full)) out.set(k, v);
  }
  return out;
}

function load(locale: string, problems: string[]): Map<string, string> {
  const merged = new Map<string, string>();
  for (const file of FILES) {
    const p = path.join(DIR, locale, `${file}.json`);
    if (!existsSync(p)) {
      problems.push(`${locale}/${file}.json is missing`);
      continue;
    }
    try {
      for (const [k, v] of flatten(JSON.parse(readFileSync(p, "utf8")) as Tree)) merged.set(k, v);
    } catch (e) {
      problems.push(`${locale}/${file}.json is not valid JSON: ${(e as Error).message}`);
    }
  }
  return merged;
}

const args = (s: string) => [...s.matchAll(/\{\s*(\w+)\s*(?=[,}])/g)].map((m) => m[1]).sort().join(",");

const en = load("en", []);
let failed = false;

for (const locale of process.argv.slice(2)) {
  const problems: string[] = [];
  const messages = load(locale, problems);
  for (const key of en.keys()) if (!messages.has(key)) problems.push(`missing key ${key}`);
  for (const key of messages.keys()) if (!en.has(key)) problems.push(`extra key ${key}`);
  for (const [key, value] of messages) {
    if (value.trim() === "") problems.push(`empty value ${key}`);
    else if (en.has(key) && args(value) !== args(en.get(key)!)) problems.push(`ICU arguments differ in ${key}: en {${args(en.get(key)!)}} vs ${locale} {${args(value)}}`);
  }
  if (problems.length) {
    failed = true;
    console.log(`✖ ${locale}: ${problems.length} problem(s)`);
    for (const p of problems.slice(0, 40)) console.log(`   - ${p}`);
  } else {
    console.log(`✔ ${locale}: ${messages.size} keys OK`);
  }
}
process.exit(failed ? 1 : 0);

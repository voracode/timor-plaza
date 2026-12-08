/**
 * Pure helpers for the audit-log "before / after" view.
 *
 * The server already stores only the changed top-level fields of an UPDATE (and redacts secrets),
 * but a changed field can itself be a big object (a whole site setting), so values are flattened
 * to dotted paths ("value.phone") and compared leaf by leaf.
 */

export type Json = null | string | number | boolean | Json[] | { [key: string]: Json };

export type DiffStatus = "added" | "removed" | "changed" | "same";

export interface DiffRow {
  /** Dotted path, e.g. "value.address.street". */
  path: string;
  before: Json | undefined;
  after: Json | undefined;
  status: DiffStatus;
}

const MAX_DEPTH = 6;

export function isPlainObject(value: unknown): value is { [key: string]: Json } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Objects become one entry per leaf; arrays, primitives and empty objects are leaves. */
export function flattenJson(value: unknown): Map<string, Json> {
  const out = new Map<string, Json>();
  const walk = (node: unknown, path: string, depth: number) => {
    if (isPlainObject(node) && Object.keys(node).length > 0 && depth < MAX_DEPTH) {
      for (const [key, child] of Object.entries(node)) walk(child, path ? `${path}.${key}` : key, depth + 1);
    } else {
      out.set(path || "(value)", node as Json);
    }
  };
  // The log stores "no snapshot" as JSON null, so a null root means "nothing recorded".
  if (value !== undefined && value !== null) walk(value, "", 0);
  return out;
}

const same = (a: Json | undefined, b: Json | undefined) => JSON.stringify(a) === JSON.stringify(b);

/** Leaf-by-leaf comparison of two audit snapshots (either may be null/undefined). */
export function diffJson(before: unknown, after: unknown): DiffRow[] {
  const b = flattenJson(before);
  const a = flattenJson(after);
  const paths = [...new Set([...b.keys(), ...a.keys()])];
  return paths.map((path): DiffRow => {
    const hasB = b.has(path);
    const hasA = a.has(path);
    const bv = b.get(path);
    const av = a.get(path);
    const status: DiffStatus = hasB && hasA ? (same(bv, av) ? "same" : "changed") : hasA ? "added" : "removed";
    return { path, before: bv, after: av, status };
  });
}

/** Compact, readable rendering of one value. Strings are quoted so "" and "null" stay distinguishable. */
export function formatJsonValue(value: Json | undefined): string {
  if (value === undefined) return "";
  if (typeof value === "string") return JSON.stringify(value);
  if (value !== null && typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

export function countByStatus(rows: DiffRow[]): Record<DiffStatus, number> {
  const counts: Record<DiffStatus, number> = { added: 0, removed: 0, changed: 0, same: 0 };
  for (const row of rows) counts[row.status]++;
  return counts;
}

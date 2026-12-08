/**
 * Pure helpers that prepare data for the audit log: remove secrets, make it
 * JSON-safe, bound its size, and reduce an UPDATE to just the fields that changed.
 */

export const REDACTED = "[REDACTED]";

const SENSITIVE_KEY =
  /(pass(word)?|passwd|secret|token|backup_?codes|authorization|cookie|api_?key|private_?key|credential|otp|totp)/i;

const MAX_DEPTH = 6;
const MAX_STRING = 2000;
const MAX_ARRAY = 50;

/** Keys that change on every write and would only add noise to a diff. */
const NOISE_KEYS = new Set(["updatedAt", "createdAt"]);

type Json = null | string | number | boolean | Json[] | { [key: string]: Json };

function toSafe(value: unknown, depth: number, seen: WeakSet<object>): Json {
  if (value === null || value === undefined) return null;

  switch (typeof value) {
    case "string":
      return value.length > MAX_STRING
        ? `${value.slice(0, MAX_STRING)}…[truncated ${value.length - MAX_STRING} chars]`
        : value;
    case "number":
      return Number.isFinite(value) ? value : String(value);
    case "boolean":
      return value;
    case "bigint":
      return value.toString();
    case "function":
    case "symbol":
      return null;
  }

  const obj = value as object;
  if (obj instanceof Date) return Number.isNaN(obj.getTime()) ? null : obj.toISOString();
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(obj)) return `[binary ${obj.length} bytes]`;
  if (obj instanceof Uint8Array) return `[binary ${obj.byteLength} bytes]`;

  if (depth >= MAX_DEPTH) return "[max depth]";
  if (seen.has(obj)) return "[circular]";
  seen.add(obj);

  // Prisma Decimal and friends serialise themselves.
  const maybeJson = (obj as { toJSON?: () => unknown }).toJSON;
  if (typeof maybeJson === "function" && !Array.isArray(obj)) {
    return toSafe(maybeJson.call(obj), depth + 1, seen);
  }

  if (Array.isArray(obj)) {
    const items = obj.slice(0, MAX_ARRAY).map((v) => toSafe(v, depth + 1, seen));
    if (obj.length > MAX_ARRAY) items.push(`[+${obj.length - MAX_ARRAY} more]`);
    return items;
  }

  const out: { [key: string]: Json } = {};
  for (const [key, v] of Object.entries(obj)) {
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : toSafe(v, depth + 1, seen);
  }
  return out;
}

/** JSON-safe, secret-free, size-bounded copy of `value`. `undefined` → `null`. */
export function redact(value: unknown): Json {
  return toSafe(value, 0, new WeakSet());
}

export interface FieldChanges {
  before: { [key: string]: Json };
  after: { [key: string]: Json };
}

/**
 * Compare two object snapshots and keep only the keys that differ.
 * Returns null when nothing meaningful changed.
 */
export function changedFields(before: unknown, after: unknown): FieldChanges | null {
  const b = redact(before);
  const a = redact(after);
  if (!b || !a || typeof b !== "object" || typeof a !== "object" || Array.isArray(b) || Array.isArray(a)) {
    return null;
  }

  const result: FieldChanges = { before: {}, after: {} };
  for (const key of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (NOISE_KEYS.has(key)) continue;
    // A key present on only ONE side is not an edit: it is a relation or aggregate
    // that one query included (`include: { category: … }`) and the other did not.
    if (!Object.hasOwn(b, key) || !Object.hasOwn(a, key)) continue;
    const bv = b[key] ?? null;
    const av = a[key] ?? null;
    if (JSON.stringify(bv) !== JSON.stringify(av)) {
      result.before[key] = bv;
      result.after[key] = av;
    }
  }
  return Object.keys(result.after).length ? result : null;
}

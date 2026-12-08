import type { z } from "zod";

export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Flatten `?a=1&a=2` to the first value so a Zod query schema can read it. */
export function firstValues(sp: RawSearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(sp)) {
    const v = Array.isArray(value) ? value[0] : value;
    if (v !== undefined) out[key] = v;
  }
  return out;
}

/** Parse list filters from the URL; a malformed value falls back to the defaults instead of a 500. */
export function parseListQuery<S extends z.ZodType>(schema: S, sp: RawSearchParams): z.infer<S> {
  const parsed = schema.safeParse(firstValues(sp));
  return parsed.success ? parsed.data : schema.parse({});
}

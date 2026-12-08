import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";

/**
 * Cache layer for the PUBLIC site.
 *
 * Public pages are rendered per request (`dynamic = "force-dynamic"`), so
 * `next build` never needs a database — but the database queries behind them
 * are cached, tagged by content type, and refreshed:
 *   - automatically every 5 minutes (stale-while-revalidate),
 *   - immediately when staff change content: `adminRoute()` calls
 *     `revalidatePublic()` after every successful admin write, and the cron
 *     job does the same after archiving expired items.
 *
 * Cached functions must return plain JSON-serialisable data (dates as ISO
 * strings, Decimals as numbers) — that is what comes back out of the cache.
 */

export const PUBLIC_TAGS = ["tenants", "events", "movies", "jobs", "spaces", "settings", "buildings"] as const;
export type PublicTag = (typeof PUBLIC_TAGS)[number];

const REVALIDATE_SECONDS = 300;

export function cachedQuery<Args extends unknown[], Result>(
  name: string,
  tags: readonly PublicTag[],
  fn: (...args: Args) => Promise<Result>,
): (...args: Args) => Promise<Result> {
  return unstable_cache(fn, ["public", name], { tags: [...tags], revalidate: REVALIDATE_SECONDS });
}

/** Expire cached public data right away (next request re-queries the database). */
export function revalidatePublic(tags: readonly PublicTag[] = PUBLIC_TAGS): void {
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (error) {
      // Outside a Next.js request (scripts, tests) there is nothing to revalidate.
      console.warn(`[cache] could not revalidate "${tag}":`, (error as Error).message);
    }
  }
}

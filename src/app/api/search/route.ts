import { after } from "next/server";
import { getClientIp } from "@/lib/http/request";
import { json, route } from "@/lib/http/handler";
import { enforceRateLimit } from "@/lib/rate-limit";
import { searchQuerySchema } from "@/lib/validation/public";
import { logSearch, search } from "@/server/services/search";

/**
 * GET /api/search?q=burger&types=stores,dining&limit=5&locale=en
 * Public, rate limited, typo tolerant. Results are grouped by type.
 */
export const GET = route(async (req) => {
  enforceRateLimit("search", getClientIp(req.headers));

  const query = searchQuerySchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const results = await search(query);

  after(() => logSearch(query, results.total));
  return json(results);
});

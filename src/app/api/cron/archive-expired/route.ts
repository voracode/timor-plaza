import { timingSafeEqual } from "node:crypto";
import { getAuthEnv } from "@/lib/env";
import { Errors } from "@/lib/http/errors";
import { json, route } from "@/lib/http/handler";
import { revalidatePublic } from "@/lib/public-cache";
import { archiveExpired } from "@/server/services/maintenance";

/** Constant-time comparison of the presented bearer token with CRON_SECRET. */
function authorised(header: string | null): boolean {
  const secret = getAuthEnv().CRON_SECRET;
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Housekeeping endpoint for the host's scheduler:
 *   curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://timorplaza.com/api/cron/archive-expired
 * Disabled (always 401) until CRON_SECRET is configured.
 */
const handler = route(async (req) => {
  if (!authorised(req.headers.get("authorization"))) throw Errors.unauthenticated("Invalid cron credentials");
  const result = await archiveExpired();
  if (result.eventsArchived || result.vacanciesClosed) revalidatePublic(["events", "jobs"]);
  return json(result);
});

export const POST = handler;
export const GET = handler;

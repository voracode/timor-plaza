import { route } from "@/lib/http/handler";
import { assertSameOrigin, getClientIp, readJson } from "@/lib/http/request";
import { enforceRateLimit } from "@/lib/rate-limit";
import { newsletterSchema } from "@/lib/validation/public";
import { subscribe } from "@/server/services/newsletter";

/** Subscribe. Always answers 201 so the endpoint cannot be used to discover who is subscribed. */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  enforceRateLimit("newsletter", getClientIp(req.headers));

  await subscribe(await readJson(req, newsletterSchema));
  return Response.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
});

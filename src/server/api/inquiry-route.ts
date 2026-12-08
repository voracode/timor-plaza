import "server-only";
import type { NextRequest } from "next/server";
import type { z } from "zod";
import { route } from "@/lib/http/handler";
import { assertSameOrigin, getClientIp, getUserAgent, readJson } from "@/lib/http/request";
import { enforceRateLimit, type RateLimitName } from "@/lib/rate-limit";
import { createInquiry } from "@/server/services/inquiries";
import type { AnyInquiryInput } from "@/lib/validation/public";

/**
 * Factory for the public "send us a message" endpoints (/api/contact,
 * /api/leasing-inquiry, /api/inquiries): same-origin check → per-IP rate limit
 * → Zod validation → store + notify. A filled honeypot gets the same 201 a
 * real submission would, so bots cannot tell they were dropped.
 */
export function inquiryRoute<S extends z.ZodType<AnyInquiryInput>>(schema: S, limit: RateLimitName) {
  return route(async (req: NextRequest) => {
    assertSameOrigin(req);
    const ip = getClientIp(req.headers);
    enforceRateLimit(limit, ip);

    const input = await readJson(req, schema);
    await createInquiry(input, { ip, userAgent: getUserAgent(req.headers) });

    return Response.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
  });
}

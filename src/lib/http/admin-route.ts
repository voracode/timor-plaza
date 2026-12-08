import "server-only";
import type { NextRequest } from "next/server";
import type { AuthUser } from "@/lib/auth-user";
import { requirePermission } from "@/lib/auth-guards";
import type { Permission } from "@/lib/rbac";
import { revalidatePublic } from "@/lib/public-cache";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { z } from "zod";
import { idSchema } from "@/lib/validation/common";
import { json, route } from "./handler";
import { assertSameOrigin, getClientIp } from "./request";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export interface AdminRouteArgs<Ctx> {
  req: NextRequest;
  ctx: Ctx;
  user: AuthUser;
}

/**
 * The ONLY way to define a /api/admin/** handler. It enforces, in order:
 *   1. same-origin check on state-changing methods (CSRF),
 *   2. authentication + the RBAC permission(s) the handler declares,
 *   3. a per-user write rate limit,
 * and converts thrown errors into the standard JSON error body.
 *
 * `permission` may be a list: ANY one grants access (handlers then narrow
 * further when a single route serves several modules).
 */
export function adminRoute<Ctx = unknown>(
  permission: Permission | readonly Permission[],
  handler: (args: AdminRouteArgs<Ctx>) => Promise<Response | object | null | undefined>,
) {
  return route<Ctx>(async (req, ctx) => {
    const mutating = MUTATING.has(req.method);
    if (mutating) assertSameOrigin(req, "strict");

    const user = await requirePermission(permission, req);
    if (mutating) enforceRateLimit("adminWrite", getClientIp(req.headers), user.id);

    const result = await handler({ req, ctx, user });

    // A successful write may change what visitors see: expire the public cache now
    // (a handler that throws never reaches this line, so failed writes cost nothing).
    if (mutating) revalidatePublic();
    return result;
  });
}

/** `{ params }` context for dynamic admin routes. */
export type IdParams = { params: Promise<{ id: string }> };

/** Validated `[id]` route parameter. */
export async function paramId(ctx: IdParams): Promise<string> {
  return idSchema.parse((await ctx.params).id);
}

/** Validate the query string with a Zod schema. */
export function parseQuery<S extends z.ZodType>(req: NextRequest, schema: S): z.infer<S> {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams));
}

/** 201 Created with a JSON body. */
export function created(data: unknown): Response {
  return json(data, { status: 201 });
}

/** A file download (always `attachment`, never rendered inline, never cached). */
export function attachment(body: BodyInit, filename: string, contentType: string): Response {
  const safe = filename.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "download";
  return new Response(body, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

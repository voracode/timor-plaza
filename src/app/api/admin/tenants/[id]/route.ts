import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { tenantUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { deleteTenant, getTenant, updateTenant } from "@/server/admin/tenants";

export const GET = adminRoute<IdParams>("directory:read", async ({ ctx }) => getTenant(await paramId(ctx)));

// Either permission opens the route; updateTenant() narrows: Marketing may only toggle `isFeatured`.
export const PATCH = adminRoute<IdParams>(["tenant:update", "tenant:feature"], async ({ req, ctx, user }) =>
  updateTenant(adminCtx(user, req), await paramId(ctx), await readJson(req, tenantUpdateSchema, 256 * 1024)),
);

export const DELETE = adminRoute<IdParams>("tenant:delete", async ({ req, ctx, user }) => {
  await deleteTenant(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

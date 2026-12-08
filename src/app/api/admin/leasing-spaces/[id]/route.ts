import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { spaceUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { deleteSpace, getSpace, updateSpace } from "@/server/admin/leasing";

export const GET = adminRoute<IdParams>("leasingSpace:read", async ({ ctx }) => getSpace(await paramId(ctx)));

export const PATCH = adminRoute<IdParams>("leasingSpace:update", async ({ req, ctx, user }) =>
  updateSpace(adminCtx(user, req), await paramId(ctx), await readJson(req, spaceUpdateSchema)),
);

export const DELETE = adminRoute<IdParams>("leasingSpace:delete", async ({ req, ctx, user }) => {
  await deleteSpace(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

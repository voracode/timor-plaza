import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { floorUpdateSchema } from "@/lib/validation/admin";
import { deleteFloor, updateFloor } from "@/server/admin/buildings";
import { adminCtx } from "@/server/admin/context";

export const PATCH = adminRoute<IdParams>("building:manage", async ({ req, ctx, user }) =>
  updateFloor(adminCtx(user, req), await paramId(ctx), await readJson(req, floorUpdateSchema)),
);

export const DELETE = adminRoute<IdParams>("building:manage", async ({ req, ctx, user }) => {
  await deleteFloor(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

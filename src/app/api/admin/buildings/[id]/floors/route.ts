import { adminRoute, created, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { floorSchema } from "@/lib/validation/admin";
import { createFloor } from "@/server/admin/buildings";
import { adminCtx } from "@/server/admin/context";

export const POST = adminRoute<IdParams>("building:manage", async ({ req, ctx, user }) =>
  created(await createFloor(adminCtx(user, req), await paramId(ctx), await readJson(req, floorSchema))),
);

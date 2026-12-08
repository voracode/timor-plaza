import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { buildingUpdateSchema } from "@/lib/validation/admin";
import { updateBuilding } from "@/server/admin/buildings";
import { adminCtx } from "@/server/admin/context";

export const PATCH = adminRoute<IdParams>("building:manage", async ({ req, ctx, user }) =>
  updateBuilding(adminCtx(user, req), await paramId(ctx), await readJson(req, buildingUpdateSchema)),
);

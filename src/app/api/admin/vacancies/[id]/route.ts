import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { vacancyUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { deleteVacancy, getVacancy, updateVacancy } from "@/server/admin/careers";

export const GET = adminRoute<IdParams>("vacancy:read", async ({ ctx }) => getVacancy(await paramId(ctx)));

export const PATCH = adminRoute<IdParams>("vacancy:update", async ({ req, ctx, user }) =>
  updateVacancy(adminCtx(user, req), await paramId(ctx), await readJson(req, vacancyUpdateSchema, 256 * 1024)),
);

export const DELETE = adminRoute<IdParams>("vacancy:delete", async ({ req, ctx, user }) => {
  await deleteVacancy(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

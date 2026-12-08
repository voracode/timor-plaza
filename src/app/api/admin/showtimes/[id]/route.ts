import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { showtimeUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { deleteShowtime, updateShowtime } from "@/server/admin/cinema";

export const PATCH = adminRoute<IdParams>("cinema:manage", async ({ req, ctx, user }) =>
  updateShowtime(adminCtx(user, req), await paramId(ctx), await readJson(req, showtimeUpdateSchema)),
);

export const DELETE = adminRoute<IdParams>("cinema:manage", async ({ req, ctx, user }) => {
  await deleteShowtime(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { movieUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { deleteMovie, getMovie, updateMovie } from "@/server/admin/cinema";

export const GET = adminRoute<IdParams>("content:read", async ({ ctx }) => getMovie(await paramId(ctx)));

export const PATCH = adminRoute<IdParams>("cinema:manage", async ({ req, ctx, user }) =>
  updateMovie(adminCtx(user, req), await paramId(ctx), await readJson(req, movieUpdateSchema)),
);

export const DELETE = adminRoute<IdParams>("cinema:manage", async ({ req, ctx, user }) => {
  await deleteMovie(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { userUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { deleteUser, getUser, updateUser } from "@/server/admin/users";

export const GET = adminRoute<IdParams>("user:read", async ({ ctx }) => getUser(await paramId(ctx)));

/** Change name / role / isActive. Suspending or changing a role signs the person out everywhere. */
export const PATCH = adminRoute<IdParams>("user:update", async ({ req, ctx, user }) =>
  updateUser(adminCtx(user, req), await paramId(ctx), await readJson(req, userUpdateSchema)),
);

export const DELETE = adminRoute<IdParams>("user:delete", async ({ req, ctx, user }) => {
  await deleteUser(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { adminCtx } from "@/server/admin/context";
import { resetPassword } from "@/server/admin/users";

/** Generates a new temporary password (returned once) and signs the user out everywhere. */
export const POST = adminRoute<IdParams>("user:update", async ({ req, ctx, user }) =>
  resetPassword(adminCtx(user, req), await paramId(ctx)),
);

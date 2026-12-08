import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { adminCtx } from "@/server/admin/context";
import { disableTwoFactor } from "@/server/admin/users";

/** Lost authenticator: removes two-factor auth so the user can sign in and enrol again. */
export const POST = adminRoute<IdParams>("user:update", async ({ req, ctx, user }) => {
  await disableTwoFactor(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

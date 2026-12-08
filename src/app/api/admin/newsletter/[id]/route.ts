import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { subscriberUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { deleteSubscriber, setSubscriberActive } from "@/server/admin/newsletter";

export const PATCH = adminRoute<IdParams>("newsletter:manage", async ({ req, ctx, user }) =>
  setSubscriberActive(adminCtx(user, req), await paramId(ctx), (await readJson(req, subscriberUpdateSchema)).isActive),
);

/** Right-to-erasure: removes the address entirely. */
export const DELETE = adminRoute<IdParams>("newsletter:manage", async ({ req, ctx, user }) => {
  await deleteSubscriber(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

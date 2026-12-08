import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { eventUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { deleteEvent, getEvent, updateEvent } from "@/server/admin/events";

export const GET = adminRoute<IdParams>("content:read", async ({ ctx }) => getEvent(await paramId(ctx)));

// Changing `status` to PUBLISHED / ARCHIVED additionally needs content:publish (checked in the service).
export const PATCH = adminRoute<IdParams>("content:update", async ({ req, ctx, user }) =>
  updateEvent(adminCtx(user, req), await paramId(ctx), await readJson(req, eventUpdateSchema, 256 * 1024)),
);

export const DELETE = adminRoute<IdParams>("content:delete", async ({ req, ctx, user }) => {
  await deleteEvent(adminCtx(user, req), await paramId(ctx));
  return { ok: true };
});

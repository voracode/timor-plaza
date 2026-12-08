import { adminRoute, created, parseQuery } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { eventCreateSchema, eventListQuerySchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { createEvent, listEvents } from "@/server/admin/events";

/** Events, promos and news (the "Happenings" module). */
export const GET = adminRoute("content:read", async ({ req }) => listEvents(parseQuery(req, eventListQuerySchema)));

export const POST = adminRoute("content:create", async ({ req, user }) =>
  created(await createEvent(adminCtx(user, req), await readJson(req, eventCreateSchema, 256 * 1024))),
);

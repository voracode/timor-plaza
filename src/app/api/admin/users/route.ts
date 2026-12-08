import { adminRoute, created, parseQuery } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { userCreateSchema, userListQuerySchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { createUser, listUsers } from "@/server/admin/users";

export const GET = adminRoute("user:read", async ({ req }) => listUsers(parseQuery(req, userListQuerySchema)));

/**
 * Create a staff account (public sign-up is disabled). Omit `password` to get a
 * generated temporary one back — shown ONCE in this response and never stored in clear.
 */
export const POST = adminRoute("user:create", async ({ req, user }) =>
  created(await createUser(adminCtx(user, req), await readJson(req, userCreateSchema))),
);

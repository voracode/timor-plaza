import { adminRoute, created, parseQuery } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { spaceCreateSchema, spaceListQuerySchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { createSpace, listSpaces } from "@/server/admin/leasing";

export const GET = adminRoute("leasingSpace:read", async ({ req }) => listSpaces(parseQuery(req, spaceListQuerySchema)));

export const POST = adminRoute("leasingSpace:create", async ({ req, user }) =>
  created(await createSpace(adminCtx(user, req), await readJson(req, spaceCreateSchema))),
);

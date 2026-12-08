import { adminRoute, created, parseQuery } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { tenantCreateSchema, tenantListQuerySchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { createTenant, listTenants } from "@/server/admin/tenants";

export const GET = adminRoute("directory:read", async ({ req }) =>
  listTenants(parseQuery(req, tenantListQuerySchema)),
);

export const POST = adminRoute("tenant:create", async ({ req, user }) =>
  created(await createTenant(adminCtx(user, req), await readJson(req, tenantCreateSchema, 256 * 1024))),
);

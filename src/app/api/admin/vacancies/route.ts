import { adminRoute, created, parseQuery } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { vacancyCreateSchema, vacancyListQuerySchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { createVacancy, listVacancies } from "@/server/admin/careers";

export const GET = adminRoute("vacancy:read", async ({ req }) => listVacancies(parseQuery(req, vacancyListQuerySchema)));

export const POST = adminRoute("vacancy:create", async ({ req, user }) =>
  created(await createVacancy(adminCtx(user, req), await readJson(req, vacancyCreateSchema, 256 * 1024))),
);

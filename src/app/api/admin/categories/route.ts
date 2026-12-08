import { z } from "zod";
import { adminRoute, parseQuery } from "@/lib/http/admin-route";
import { listCategories } from "@/server/admin/buildings";

const querySchema = z.object({
  kind: z.enum(["RETAIL", "DINING", "CORPORATE", "EVENT", "JOB_DEPARTMENT"]).optional(),
});

/** Read-only category list for the dropdowns in every admin form. */
export const GET = adminRoute("dashboard:read", async ({ req }) => listCategories(parseQuery(req, querySchema).kind));

import { adminRoute, parseQuery } from "@/lib/http/admin-route";
import { applicationListQuerySchema } from "@/lib/validation/admin";
import { listApplications } from "@/server/admin/careers";

/** Applicant pipeline. `?pool=talent-pool` lists general (no-vacancy) submissions. */
export const GET = adminRoute("application:read", async ({ req }) =>
  listApplications(parseQuery(req, applicationListQuerySchema)),
);

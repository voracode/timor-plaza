import { adminCtx } from "@/server/admin/context";
import { adminRoute } from "@/lib/http/admin-route";
import { dashboardSummary } from "@/server/admin/analytics";

/** KPI cards + chart data, filtered to what the caller's role may see. */
export const GET = adminRoute("dashboard:read", async ({ req, user }) => dashboardSummary(adminCtx(user, req)));

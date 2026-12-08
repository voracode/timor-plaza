import { adminRoute, attachment, parseQuery } from "@/lib/http/admin-route";
import { formatAuditTimestamp } from "@/lib/format";
import { subscriberListQuerySchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { exportSubscribersCsv } from "@/server/admin/newsletter";

export const GET = adminRoute("newsletter:export", async ({ req, user }) => {
  const csv = await exportSubscribersCsv(adminCtx(user, req), parseQuery(req, subscriberListQuerySchema));
  const stamp = formatAuditTimestamp(new Date()).slice(0, 10);
  return attachment(csv, `timor-plaza-newsletter-${stamp}.csv`, "text/csv; charset=utf-8");
});

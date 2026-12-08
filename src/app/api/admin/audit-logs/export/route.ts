import { adminRoute, attachment, parseQuery } from "@/lib/http/admin-route";
import { formatAuditTimestamp } from "@/lib/format";
import { auditListQuerySchema } from "@/lib/validation/admin";
import { exportAuditLogsCsv } from "@/server/admin/audit-logs";
import { adminCtx } from "@/server/admin/context";

/** CSV download of the filtered audit log. The export itself is recorded (action EXPORT). */
export const GET = adminRoute("auditLog:export", async ({ req, user }) => {
  const csv = await exportAuditLogsCsv(adminCtx(user, req), parseQuery(req, auditListQuerySchema));
  const stamp = formatAuditTimestamp(new Date()).slice(0, 10);
  return attachment(csv, `timor-plaza-audit-${stamp}.csv`, "text/csv; charset=utf-8");
});

import { adminRoute, parseQuery } from "@/lib/http/admin-route";
import { auditListQuerySchema } from "@/lib/validation/admin";
import { listAuditLogs } from "@/server/admin/audit-logs";

/** Immutable audit trail. `from` / `to` are Asia/Dili wall-clock values, e.g. 2026-12-01T00:00. */
export const GET = adminRoute("auditLog:read", async ({ req }) => listAuditLogs(parseQuery(req, auditListQuerySchema)));

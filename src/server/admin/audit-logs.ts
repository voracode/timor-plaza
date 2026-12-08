import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { getDb } from "@/lib/db";
import { formatAuditTimestamp } from "@/lib/format";
import { Errors } from "@/lib/http/errors";
import type { auditListQuerySchema } from "@/lib/validation/admin";
import { containsAny, paging, toPage, type AdminCtx } from "./context";

type AuditQuery = z.infer<typeof auditListQuerySchema>;

const EXPORT_LIMIT = 20_000;

function buildWhere(query: AuditQuery): Prisma.AuditLogWhereInput {
  return {
    ...(query.actorId ? { actorId: query.actorId } : {}),
    ...(query.action ? { action: query.action } : {}),
    ...(query.entityType ? { entityType: query.entityType } : {}),
    ...(query.entityId ? { entityId: query.entityId } : {}),
    ...(query.from || query.to
      ? { createdAt: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) } }
      : {}),
    ...containsAny(query.q, ["entityType", "entityId", "ipAddress"] as const),
  };
}

const ACTOR = { select: { id: true, name: true, email: true, role: true } } as const;

export async function listAuditLogs(query: AuditQuery) {
  const where = buildWhere(query);
  const db = getDb();
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, include: { actor: ACTOR }, orderBy: { createdAt: "desc" }, ...paging(query) }),
    db.auditLog.count({ where }),
  ]);
  // Stored in UTC; shown in Asia/Dili.
  const items = rows.map((r) => ({ ...r, createdAtDili: formatAuditTimestamp(r.createdAt) }));
  return toPage(items, total, query);
}

/** CSV export (Asia/Dili + UTC timestamps). The export itself is audited. */
export async function exportAuditLogsCsv(ctx: AdminCtx, query: AuditQuery): Promise<string> {
  const db = getDb();
  const where = buildWhere(query);
  const total = await db.auditLog.count({ where });
  if (total > EXPORT_LIMIT) {
    throw Errors.badRequest(`Too many rows (${total}). Narrow the date range to at most ${EXPORT_LIMIT} entries.`);
  }

  const rows = await db.auditLog.findMany({ where, include: { actor: ACTOR }, orderBy: { createdAt: "desc" } });

  await writeAudit(db, {
    actorId: ctx.actor.id,
    action: "EXPORT",
    entityType: "AuditLog",
    after: { rows: rows.length, from: query.from ?? null, to: query.to ?? null, action: query.action ?? null },
    meta: ctx.meta,
  });

  return toCsv(
    ["time_asia_dili", "time_utc", "actor_name", "actor_email", "actor_role", "action", "entity_type", "entity_id", "ip", "user_agent", "before", "after"],
    rows.map((r) => [
      formatAuditTimestamp(r.createdAt),
      r.createdAt,
      r.actor?.name ?? "system",
      r.actor?.email ?? "",
      r.actor?.role ?? "",
      r.action,
      r.entityType,
      r.entityId,
      r.ipAddress,
      r.userAgent,
      r.beforeJson,
      r.afterJson,
    ]),
  );
}

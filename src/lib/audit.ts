import "server-only";
import { Prisma, type AuditAction, type PrismaClient } from "@/generated/prisma/client";
import { changedFields, redact } from "@/lib/audit-redact";
import { getClientIp, getUserAgent } from "@/lib/http/request";

/** Either the shared client or an interactive-transaction client. */
export type DbClient = PrismaClient | Prisma.TransactionClient;

export interface AuditMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuditEntry {
  actorId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  meta?: AuditMeta;
}

/** IP + user-agent from a request/headers, for `AuditEntry.meta`. */
export function auditMeta(source: Request | Headers): AuditMeta {
  const headers = source instanceof Headers ? source : source.headers;
  return { ipAddress: getClientIp(headers), userAgent: getUserAgent(headers) };
}

const toJson = (v: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull => {
  const safe = redact(v);
  return safe === null ? Prisma.JsonNull : (safe as Prisma.InputJsonValue);
};

/**
 * Append an entry to the immutable audit log.
 *
 * Call it INSIDE the same `db.$transaction` as the mutation it describes so the
 * two commit (or roll back) together. UPDATE / STATUS_CHANGE entries store only
 * the fields that changed, with secrets redacted; a no-op update writes nothing.
 * Timestamps are stored in UTC and rendered in Asia/Dili by `formatAuditTimestamp`.
 */
export async function writeAudit(db: DbClient, entry: AuditEntry): Promise<void> {
  let before: unknown = entry.before;
  let after: unknown = entry.after;

  if ((entry.action === "UPDATE" || entry.action === "STATUS_CHANGE") && before && after) {
    const diff = changedFields(before, after);
    if (!diff) return;
    before = diff.before;
    after = diff.after;
  }

  await db.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      beforeJson: before === undefined ? Prisma.JsonNull : toJson(before),
      afterJson: after === undefined ? Prisma.JsonNull : toJson(after),
      ipAddress: entry.meta?.ipAddress ?? null,
      userAgent: entry.meta?.userAgent ?? null,
    },
  });
}

/**
 * Fire-and-forget variant for events that must never block the user
 * (login, logout, failed login, downloads). Failures are logged, not thrown.
 */
export async function writeAuditSafe(db: DbClient, entry: AuditEntry): Promise<void> {
  try {
    await writeAudit(db, entry);
  } catch (error) {
    console.error("[audit] failed to write entry", entry.action, entry.entityType, error);
  }
}

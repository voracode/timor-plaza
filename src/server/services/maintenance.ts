import "server-only";
import { getDb } from "@/lib/db";
import { writeAudit } from "@/lib/audit";

export interface ArchiveResult {
  eventsArchived: number;
  vacanciesClosed: number;
}

/**
 * Scheduled housekeeping (called by /api/cron/archive-expired, e.g. every
 * 15 minutes from the host's cron):
 *  - PUBLISHED events/promos past `expiresAt` → ARCHIVED, so an expired
 *    campaign from a past year can never linger on the public site,
 *  - OPEN vacancies past `deadlineAt` → CLOSED.
 * Each change is recorded in the audit log as a system action (no actor).
 *
 * Public queries also filter on the expiry instant, so correctness never
 * depends on this job having run; it only keeps the admin lists tidy.
 */
export async function archiveExpired(now = new Date()): Promise<ArchiveResult> {
  const db = getDb();

  return db.$transaction(async (tx) => {
    const events = await tx.eventPromo.findMany({
      where: { status: "PUBLISHED", expiresAt: { lte: now } },
      select: { id: true, slug: true, expiresAt: true },
    });
    for (const e of events) {
      await tx.eventPromo.update({ where: { id: e.id }, data: { status: "ARCHIVED" } });
      await writeAudit(tx, {
        actorId: null,
        action: "STATUS_CHANGE",
        entityType: "EventPromo",
        entityId: e.id,
        before: { status: "PUBLISHED" },
        after: { status: "ARCHIVED", reason: "expired", slug: e.slug, expiresAt: e.expiresAt },
      });
    }

    const vacancies = await tx.jobVacancy.findMany({
      where: { status: "OPEN", deadlineAt: { lte: now } },
      select: { id: true, slug: true, deadlineAt: true },
    });
    for (const v of vacancies) {
      await tx.jobVacancy.update({ where: { id: v.id }, data: { status: "CLOSED" } });
      await writeAudit(tx, {
        actorId: null,
        action: "STATUS_CHANGE",
        entityType: "JobVacancy",
        entityId: v.id,
        before: { status: "OPEN" },
        after: { status: "CLOSED", reason: "deadline passed", slug: v.slug, deadlineAt: v.deadlineAt },
      });
    }

    return { eventsArchived: events.length, vacanciesClosed: vacancies.length };
  });
}

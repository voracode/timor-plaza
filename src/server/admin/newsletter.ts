import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { getDb } from "@/lib/db";
import { formatAuditTimestamp } from "@/lib/format";
import { Errors } from "@/lib/http/errors";
import type { subscriberListQuerySchema } from "@/lib/validation/admin";
import { containsAny, paging, toPage, type AdminCtx } from "./context";

type Query = z.infer<typeof subscriberListQuerySchema>;

const where = (q: Pick<Query, "active" | "q">): Prisma.NewsletterSubscriberWhereInput => ({
  ...(q.active ? { isActive: q.active === "true" } : {}),
  ...containsAny(q.q, ["email"] as const),
});

export async function listSubscribers(query: Query) {
  const w = where(query);
  const db = getDb();
  const [items, total, active] = await Promise.all([
    db.newsletterSubscriber.findMany({ where: w, orderBy: { subscribedAt: "desc" }, ...paging(query) }),
    db.newsletterSubscriber.count({ where: w }),
    db.newsletterSubscriber.count({ where: { isActive: true } }),
  ]);
  return { ...toPage(items, total, query), activeSubscribers: active };
}

export async function setSubscriberActive(ctx: AdminCtx, id: string, isActive: boolean) {
  return getDb().$transaction(async (tx) => {
    const before = await tx.newsletterSubscriber.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Subscriber");
    const after = await tx.newsletterSubscriber.update({
      where: { id },
      data: { isActive, unsubscribedAt: isActive ? null : new Date() },
    });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "STATUS_CHANGE", entityType: "NewsletterSubscriber", entityId: id, before: { isActive: before.isActive }, after: { isActive: after.isActive }, meta: ctx.meta });
    return after;
  });
}

/** Right-to-erasure: remove the address entirely. */
export async function deleteSubscriber(ctx: AdminCtx, id: string) {
  await getDb().$transaction(async (tx) => {
    const before = await tx.newsletterSubscriber.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Subscriber");
    await tx.newsletterSubscriber.delete({ where: { id } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "NewsletterSubscriber", entityId: id, before: { locale: before.locale }, meta: ctx.meta });
  });
}

export async function exportSubscribersCsv(ctx: AdminCtx, query: Pick<Query, "active" | "q">): Promise<string> {
  const db = getDb();
  const rows = await db.newsletterSubscriber.findMany({ where: where(query), orderBy: { subscribedAt: "asc" } });
  await writeAudit(db, { actorId: ctx.actor.id, action: "EXPORT", entityType: "NewsletterSubscriber", after: { rows: rows.length, active: query.active ?? "all" }, meta: ctx.meta });
  return toCsv(
    ["email", "locale", "status", "subscribed_asia_dili"],
    rows.map((r) => [r.email, r.locale, r.isActive ? "active" : "unsubscribed", formatAuditTimestamp(r.subscribedAt)]),
  );
}

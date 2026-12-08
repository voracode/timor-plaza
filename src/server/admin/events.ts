import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { writeAudit, type DbClient } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { describeRecurrence } from "@/lib/format";
import { Errors } from "@/lib/http/errors";
import { can } from "@/lib/rbac";
import { deletePublicFileByUrl } from "@/lib/storage";
import type { eventCreateSchema, eventListQuerySchema, eventUpdateSchema } from "@/lib/validation/admin";
import { compact, containsAny, jsonOrNull, paging, toPage, uniqueSlug, type AdminCtx } from "./context";

type EventCreate = z.infer<typeof eventCreateSchema>;
type EventUpdate = z.infer<typeof eventUpdateSchema>;

const INCLUDE = {
  category: { select: { id: true, nameEn: true } },
  tenant: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.EventPromoInclude;

export async function listEvents(query: z.infer<typeof eventListQuerySchema>) {
  const where: Prisma.EventPromoWhereInput = {
    ...(query.type ? { type: query.type } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...containsAny(query.q, ["titleEn", "titleTet", "titlePt", "titleId", "slug"] as const),
  };
  const db = getDb();
  const [items, total] = await Promise.all([
    db.eventPromo.findMany({ where, include: INCLUDE, orderBy: [{ isFeatured: "desc" }, { updatedAt: "desc" }], ...paging(query) }),
    db.eventPromo.count({ where }),
  ]);
  return toPage(items, total, query);
}

export async function getEvent(id: string) {
  const event = await getDb().eventPromo.findUnique({ where: { id }, include: INCLUDE });
  if (!event) throw Errors.notFound("Event");
  return event;
}

async function assertRefs(db: DbClient, input: { categoryId?: string | null; tenantId?: string | null }) {
  if (input.categoryId) {
    const c = await db.category.findUnique({ where: { id: input.categoryId }, select: { kind: true } });
    if (!c || c.kind !== "EVENT") throw Errors.validation({ categoryId: ["Pick an event category"] });
  }
  if (input.tenantId && !(await db.tenant.findUnique({ where: { id: input.tenantId }, select: { id: true } }))) {
    throw Errors.validation({ tenantId: ["Unknown tenant"] });
  }
}

/** Publishing or archiving is a separate permission from editing. */
function assertCanSetStatus(ctx: AdminCtx, status: string | undefined, current?: string) {
  if (status && status !== current && status !== "DRAFT" && !can(ctx.actor.role, "content:publish")) {
    throw Errors.forbidden("You may save drafts but not publish or archive");
  }
}

function toData(input: EventCreate | EventUpdate) {
  const { minSpendUsd, recurrenceJson, ...rest } = input;
  return {
    ...compact(rest),
    ...(minSpendUsd !== undefined ? { minSpendUsd: minSpendUsd === null ? null : new Prisma.Decimal(minSpendUsd) } : {}),
    recurrenceJson: jsonOrNull(recurrenceJson),
  };
}

export async function createEvent(ctx: AdminCtx, input: EventCreate) {
  assertCanSetStatus(ctx, input.status);
  const status = input.status ?? "DRAFT";
  if (status === "PUBLISHED" && input.expiresAt && input.expiresAt <= new Date()) {
    throw Errors.validation({ expiresAt: ["Already in the past: this item would be archived immediately"] });
  }

  return getDb().$transaction(async (tx) => {
    await assertRefs(tx, input);
    const slug = input.slug ?? (await uniqueSlug(input.titleEn, async (s) => !!(await tx.eventPromo.findUnique({ where: { slug: s }, select: { id: true } })), "event"));
    const recurrenceRule =
      input.recurrenceRule ?? (input.recurrenceJson ? describeRecurrence(input.recurrenceJson) : undefined);

    const event = await tx.eventPromo.create({
      data: {
        ...toData(input),
        slug,
        recurrenceRule,
        status,
        publishedAt: status === "PUBLISHED" ? new Date() : null,
      } as Prisma.EventPromoUncheckedCreateInput,
      include: INCLUDE,
    });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "CREATE", entityType: "EventPromo", entityId: event.id, after: event, meta: ctx.meta });
    return event;
  });
}

export async function updateEvent(ctx: AdminCtx, id: string, input: EventUpdate) {
  if (!Object.keys(compact(input)).length) throw Errors.badRequest("Nothing to update");

  const result = await getDb().$transaction(async (tx) => {
    const before = await tx.eventPromo.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Event");
    assertCanSetStatus(ctx, input.status, before.status);
    await assertRefs(tx, input);

    const startsAt = input.startsAt === undefined ? before.startsAt : input.startsAt;
    const expiresAt = input.expiresAt === undefined ? before.expiresAt : input.expiresAt;
    if (startsAt && expiresAt && expiresAt <= startsAt) {
      throw Errors.validation({ expiresAt: ["Must be after the start time"] });
    }
    const status = input.status ?? before.status;
    if (status === "PUBLISHED" && expiresAt && expiresAt <= new Date()) {
      throw Errors.validation({ expiresAt: ["Already in the past: this item would be archived immediately"] });
    }

    const recurrenceRule =
      input.recurrenceRule === undefined && input.recurrenceJson ? describeRecurrence(input.recurrenceJson) : undefined;

    const data = {
      ...toData(input),
      ...(recurrenceRule ? { recurrenceRule } : {}),
      ...(status === "PUBLISHED" && !before.publishedAt ? { publishedAt: new Date() } : {}),
    } as Prisma.EventPromoUncheckedUpdateInput;
    const after = await tx.eventPromo.update({ where: { id }, data, include: INCLUDE });

    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: input.status && input.status !== before.status ? "STATUS_CHANGE" : "UPDATE",
      entityType: "EventPromo",
      entityId: id,
      before,
      after,
      meta: ctx.meta,
    });
    return { before, after };
  });

  // Replaced images are removed once the new URL is committed.
  for (const field of ["posterUrl", "bannerUrl"] as const) {
    if (input[field] !== undefined && result.before[field] && result.before[field] !== result.after[field]) {
      await deletePublicFileByUrl(result.before[field]);
    }
  }
  return result.after;
}

export async function deleteEvent(ctx: AdminCtx, id: string) {
  const removed = await getDb().$transaction(async (tx) => {
    const before = await tx.eventPromo.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Event");
    await tx.eventPromo.delete({ where: { id } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "EventPromo", entityId: id, before, meta: ctx.meta });
    return before;
  });
  await Promise.all([deletePublicFileByUrl(removed.posterUrl), deletePublicFileByUrl(removed.bannerUrl)]);
}

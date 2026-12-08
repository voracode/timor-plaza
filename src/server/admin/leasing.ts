import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { writeAudit, type DbClient } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { deletePublicFileByUrl } from "@/lib/storage";
import type { spaceCreateSchema, spaceListQuerySchema, spaceUpdateSchema } from "@/lib/validation/admin";
import { compact, containsAny, paging, toPage, type AdminCtx } from "./context";

const INCLUDE = {
  building: { select: { id: true, shortName: true, code: true } },
  floor: { select: { id: true, code: true } },
} satisfies Prisma.LeasingSpaceInclude;

export async function listSpaces(query: z.infer<typeof spaceListQuerySchema>) {
  const where: Prisma.LeasingSpaceWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.spaceType ? { spaceType: query.spaceType } : {}),
    ...(query.buildingId ? { buildingId: query.buildingId } : {}),
    ...containsAny(query.q, ["code"] as const),
  };
  const db = getDb();
  const [items, total] = await Promise.all([
    db.leasingSpace.findMany({ where, include: INCLUDE, orderBy: [{ status: "asc" }, { code: "asc" }], ...paging(query) }),
    db.leasingSpace.count({ where }),
  ]);
  return toPage(items, total, query);
}

export async function getSpace(id: string) {
  const space = await getDb().leasingSpace.findUnique({
    where: { id },
    include: { ...INCLUDE, _count: { select: { inquiries: true } } },
  });
  if (!space) throw Errors.notFound("Leasing space");
  return space;
}

async function assertBuildingFloor(db: DbClient, buildingId: string | undefined, floorId: string | null | undefined, currentBuildingId?: string) {
  const bId = buildingId ?? currentBuildingId;
  if (buildingId && !(await db.building.findUnique({ where: { id: buildingId }, select: { id: true } }))) {
    throw Errors.validation({ buildingId: ["Unknown building"] });
  }
  if (floorId) {
    const floor = await db.floor.findUnique({ where: { id: floorId }, select: { buildingId: true } });
    if (!floor || floor.buildingId !== bId) throw Errors.validation({ floorId: ["This floor is not in the selected building"] });
  }
}

const money = (n: number) => new Prisma.Decimal(n);

export async function createSpace(ctx: AdminCtx, input: z.infer<typeof spaceCreateSchema>) {
  return getDb().$transaction(async (tx) => {
    await assertBuildingFloor(tx, input.buildingId, input.floorId);
    const space = await tx.leasingSpace.create({
      data: { ...input, areaSqm: money(input.areaSqm), monthlyRateUsd: money(input.monthlyRateUsd) },
      include: INCLUDE,
    });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "CREATE", entityType: "LeasingSpace", entityId: space.id, after: space, meta: ctx.meta });
    return space;
  });
}

export async function updateSpace(ctx: AdminCtx, id: string, input: z.infer<typeof spaceUpdateSchema>) {
  const { areaSqm, monthlyRateUsd, ...rest } = input;
  const data = {
    ...compact(rest),
    ...(areaSqm !== undefined ? { areaSqm: money(areaSqm) } : {}),
    ...(monthlyRateUsd !== undefined ? { monthlyRateUsd: money(monthlyRateUsd) } : {}),
  };
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");

  const result = await getDb().$transaction(async (tx) => {
    const before = await tx.leasingSpace.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Leasing space");
    await assertBuildingFloor(tx, input.buildingId, input.floorId, before.buildingId);
    const after = await tx.leasingSpace.update({ where: { id }, data, include: INCLUDE });
    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: input.status && input.status !== before.status ? "STATUS_CHANGE" : "UPDATE",
      entityType: "LeasingSpace",
      entityId: id,
      before,
      after,
      meta: ctx.meta,
    });
    return { before, after };
  });
  if (input.floorplanPdfUrl !== undefined && result.before.floorplanPdfUrl !== result.after.floorplanPdfUrl) {
    await deletePublicFileByUrl(result.before.floorplanPdfUrl);
  }
  return result.after;
}

export async function deleteSpace(ctx: AdminCtx, id: string) {
  const removed = await getDb().$transaction(async (tx) => {
    const before = await tx.leasingSpace.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Leasing space");
    await tx.leasingSpace.delete({ where: { id } }); // inquiries keep their text; link becomes null
    await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "LeasingSpace", entityId: id, before, meta: ctx.meta });
    return before;
  });
  await deletePublicFileByUrl(removed.floorplanPdfUrl);
}

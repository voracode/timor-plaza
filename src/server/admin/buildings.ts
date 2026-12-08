import "server-only";
import type { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import type { buildingUpdateSchema, floorSchema, floorUpdateSchema } from "@/lib/validation/admin";
import { compact, type AdminCtx } from "./context";

export async function listBuildings() {
  return getDb().building.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      floors: { orderBy: { sortOrder: "asc" } },
      _count: { select: { tenants: true, leasingSpaces: true } },
    },
  });
}

export async function updateBuilding(ctx: AdminCtx, id: string, input: z.infer<typeof buildingUpdateSchema>) {
  const data = compact(input);
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");

  return getDb().$transaction(async (tx) => {
    const before = await tx.building.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Building");
    const after = await tx.building.update({ where: { id }, data });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "UPDATE", entityType: "Building", entityId: id, before, after, meta: ctx.meta });
    return after;
  });
}

export async function createFloor(ctx: AdminCtx, buildingId: string, input: z.infer<typeof floorSchema>) {
  return getDb().$transaction(async (tx) => {
    const building = await tx.building.findUnique({ where: { id: buildingId }, select: { id: true } });
    if (!building) throw Errors.notFound("Building");
    const floor = await tx.floor.create({ data: { ...input, buildingId } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "CREATE", entityType: "Floor", entityId: floor.id, after: floor, meta: ctx.meta });
    return floor;
  });
}

export async function updateFloor(ctx: AdminCtx, id: string, input: z.infer<typeof floorUpdateSchema>) {
  const data = compact(input);
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");
  return getDb().$transaction(async (tx) => {
    const before = await tx.floor.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Floor");
    const after = await tx.floor.update({ where: { id }, data });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "UPDATE", entityType: "Floor", entityId: id, before, after, meta: ctx.meta });
    return after;
  });
}

export async function deleteFloor(ctx: AdminCtx, id: string) {
  await getDb().$transaction(async (tx) => {
    const before = await tx.floor.findUnique({ where: { id }, include: { _count: { select: { tenants: true, leasingSpaces: true } } } });
    if (!before) throw Errors.notFound("Floor");
    if (before._count.tenants || before._count.leasingSpaces) {
      throw Errors.conflict("This floor still has tenants or leasing spaces; move them first");
    }
    await tx.floor.delete({ where: { id } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "Floor", entityId: id, before, meta: ctx.meta });
  });
}

/** Read-only list used by every admin dropdown (tenant, event, vacancy forms). */
export async function listCategories(kind?: "RETAIL" | "DINING" | "CORPORATE" | "EVENT" | "JOB_DEPARTMENT") {
  return getDb().category.findMany({
    where: { isActive: true, ...(kind ? { kind } : {}) },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }],
    select: { id: true, kind: true, slug: true, nameEn: true, nameTet: true, namePt: true, nameId: true, iconKey: true },
  });
}

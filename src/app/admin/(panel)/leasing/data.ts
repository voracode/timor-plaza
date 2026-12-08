import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { spaceListQuerySchema } from "@/lib/validation/admin";
import type { BuildingOption } from "@/components/admin/leasing/types";
import { listBuildings } from "@/server/admin/buildings";
import { containsAny, paging, toPage } from "@/server/admin/context";
import { listSpaces } from "@/server/admin/leasing";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export interface SpaceFilters {
  query: ReturnType<typeof spaceListQuerySchema.parse>;
  featured: "true" | "false" | undefined;
}

/** Reads the URL filters, ignoring any value that is not valid instead of failing the page. */
export function parseSpaceFilters(sp: RawSearchParams): SpaceFilters {
  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    const value = Array.isArray(v) ? v[0] : v;
    if (value) flat[k] = value;
  }
  const parsed = spaceListQuerySchema.safeParse(flat);
  const query = parsed.success ? parsed.data : spaceListQuerySchema.parse({});
  const featured = flat.featured === "true" || flat.featured === "false" ? flat.featured : undefined;
  return { query, featured };
}

const INCLUDE = {
  building: { select: { id: true, shortName: true, code: true } },
  floor: { select: { id: true, code: true } },
} satisfies Prisma.LeasingSpaceInclude;

/**
 * The spaces list service has no "featured" filter, so that one case is queried here with the same
 * where/order/include; every other case goes through `listSpaces`.
 */
export async function loadSpaces({ query, featured }: SpaceFilters) {
  if (!featured) return listSpaces(query);
  const where: Prisma.LeasingSpaceWhereInput = {
    isFeatured: featured === "true",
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

/** Portfolio-wide figures for the summary strip (ignores the list filters on purpose). */
export async function availabilitySummary() {
  const agg = await getDb().leasingSpace.aggregate({
    where: { status: "AVAILABLE" },
    _count: { _all: true },
    _sum: { areaSqm: true, monthlyRateUsd: true },
  });
  return {
    units: agg._count._all,
    sqm: Number(agg._sum.areaSqm?.toString() ?? 0),
    monthlyUsd: Number(agg._sum.monthlyRateUsd?.toString() ?? 0),
  };
}

/** Open (not closed, not spam) leasing leads per space id. */
export async function openLeadCounts(spaceIds: string[]): Promise<Map<string, number>> {
  if (spaceIds.length === 0) return new Map();
  const groups = await getDb().inquiry.groupBy({
    by: ["leasingSpaceId"],
    where: {
      type: "LEASING",
      leasingSpaceId: { in: spaceIds },
      status: { not: "SPAM" },
      OR: [{ leadStage: null }, { leadStage: { notIn: ["CLOSED_WON", "CLOSED_LOST"] } }],
    },
    _count: { _all: true },
  });
  const map = new Map<string, number>();
  for (const g of groups) if (g.leasingSpaceId) map.set(g.leasingSpaceId, g._count._all);
  return map;
}

/** Buildings with their floors, as plain data for selects. */
export async function loadBuildingOptions(): Promise<BuildingOption[]> {
  const buildings = await listBuildings();
  return buildings.map((b) => ({
    id: b.id,
    name: b.name,
    shortName: b.shortName,
    floors: b.floors.map((f) => ({ id: f.id, code: f.code, name: f.name })),
  }));
}

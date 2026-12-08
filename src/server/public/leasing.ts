import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { localize } from "@/lib/localized";
import { cachedQuery } from "@/lib/public-cache";
import type { BuildingSummary, SpaceCard } from "./types";

const SELECT = {
  id: true,
  code: true,
  spaceType: true,
  status: true,
  areaSqm: true,
  monthlyRateUsd: true,
  floorplanPdfUrl: true,
  amenities: true,
  descriptionEn: true,
  descriptionTet: true,
  descriptionPt: true,
  descriptionId: true,
  isFeatured: true,
  building: { select: { code: true, shortName: true, name: true } },
  floor: { select: { code: true } },
} satisfies Prisma.LeasingSpaceSelect;

type Row = Prisma.LeasingSpaceGetPayload<{ select: typeof SELECT }>;

function toCard(row: Row, locale: string): SpaceCard {
  const area = Number(row.areaSqm.toString());
  const monthly = Number(row.monthlyRateUsd.toString());
  return {
    id: row.id,
    code: row.code,
    spaceType: row.spaceType,
    status: row.status,
    areaSqm: area,
    monthlyRateUsd: monthly,
    ratePerSqmUsd: area > 0 ? Math.round((monthly / area) * 100) / 100 : 0,
    building: row.building,
    floor: row.floor?.code ?? null,
    floorplanPdfUrl: row.floorplanPdfUrl,
    amenities: row.amenities,
    description: localize("description", row, locale),
    isFeatured: row.isFeatured,
  };
}

export interface SpaceQuery {
  spaceType?: SpaceCard["spaceType"];
  building?: string;
  locale: string;
}

/** Spaces that can be enquired about: available first, then reserved. Leased units are never listed. */
export const listSpaces = cachedQuery("spaces", ["spaces", "buildings"], async (query: SpaceQuery): Promise<SpaceCard[]> => {
  const rows = await getDb().leasingSpace.findMany({
    where: {
      status: { in: ["AVAILABLE", "RESERVED"] },
      ...(query.spaceType ? { spaceType: query.spaceType } : {}),
      ...(query.building ? { building: { code: query.building as never } } : {}),
    },
    select: SELECT,
    orderBy: [{ status: "asc" }, { isFeatured: "desc" }, { code: "asc" }],
    take: 200,
  });
  return rows.map((r) => toCard(r, query.locale));
});

export const getSpaceByCode = cachedQuery("space", ["spaces"], async (code: string, locale: string): Promise<SpaceCard | null> => {
  const row = await getDb().leasingSpace.findFirst({
    where: { code: code.toUpperCase(), status: { in: ["AVAILABLE", "RESERVED"] } },
    select: SELECT,
  });
  return row ? toCard(row, locale) : null;
});

/** Buildings with tenant counts and floors, for the precinct map and filters. */
export const listBuildingSummaries = cachedQuery("buildings", ["buildings", "tenants"], async (): Promise<BuildingSummary[]> => {
  const rows = await getDb().building.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    include: {
      floors: { orderBy: { sortOrder: "asc" }, select: { code: true, name: true } },
      _count: { select: { tenants: { where: { isActive: true } } } },
    },
  });
  return rows.map((b) => ({
    code: b.code,
    slug: b.slug,
    shortName: b.shortName,
    name: b.name,
    mapRegionId: b.mapRegionId,
    tenantCount: b._count.tenants,
    floors: b.floors,
  }));
});

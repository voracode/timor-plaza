import "server-only";
import type { Prisma, TenantType } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import type { OpeningHours } from "@/lib/format";
import { localize } from "@/lib/localized";
import { cachedQuery } from "@/lib/public-cache";
import { openingHoursSchema } from "@/lib/validation/admin";
import type {
  DirectoryGroup,
  DirectoryResult,
  DirectoryScope,
  Facet,
  TenantCard,
  TenantDetail,
} from "./types";

const DINING: TenantType[] = ["DINING"];
const STORES: TenantType[] = ["RETAIL", "BANK_ATM", "HOTEL_VENUE"];
const CORPORATE: TenantType[] = ["CORPORATE", "EMBASSY"];

export function typesFor(scope: DirectoryScope, group: DirectoryGroup = "all"): TenantType[] {
  if (scope === "corporate") return CORPORATE;
  if (group === "dining") return DINING;
  if (group === "stores") return STORES;
  return [...STORES, ...DINING];
}

const SELECT = {
  id: true,
  slug: true,
  name: true,
  legalName: true,
  tenantType: true,
  logoUrl: true,
  unitNumber: true,
  openingHoursJson: true,
  isFeatured: true,
  category: { select: { slug: true, nameEn: true, nameTet: true, namePt: true, nameId: true, iconKey: true } },
  building: { select: { code: true, shortName: true, name: true } },
  floor: { select: { code: true } },
} satisfies Prisma.TenantSelect;

type Row = Prisma.TenantGetPayload<{ select: typeof SELECT }>;

function parseHours(value: unknown): OpeningHours | null {
  if (!value) return null;
  const parsed = openingHoursSchema.safeParse(value);
  return parsed.success ? (parsed.data as OpeningHours) : null;
}

function toCard(row: Row, locale: string): TenantCard {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    legalName: row.legalName,
    tenantType: row.tenantType,
    logoUrl: row.logoUrl,
    category: row.category
      ? { slug: row.category.slug, name: localize("name", row.category, locale) ?? row.category.nameEn, iconKey: row.category.iconKey }
      : null,
    building: row.building,
    floor: row.floor?.code ?? null,
    unitNumber: row.unitNumber,
    openingHours: parseHours(row.openingHoursJson),
    isFeatured: row.isFeatured,
  };
}

export interface DirectoryQuery {
  scope: DirectoryScope;
  group?: DirectoryGroup;
  q?: string;
  category?: string;
  building?: string;
  floor?: string;
  page: number;
  pageSize: number;
  locale: string;
}

/** Filterable directory (Stores & Dining, Corporate & Embassies) with facet counts. */
export const listDirectory = cachedQuery("directory", ["tenants", "buildings"], async (query: DirectoryQuery): Promise<DirectoryResult> => {
  const db = getDb();
  const search: Prisma.TenantWhereInput = query.q
    ? { OR: [{ name: { contains: query.q, mode: "insensitive" } }, { legalName: { contains: query.q, mode: "insensitive" } }] }
    : {};
  const base: Prisma.TenantWhereInput = {
    isActive: true,
    tenantType: { in: typesFor(query.scope, query.group) },
    ...search,
  };
  const placement: Prisma.TenantWhereInput = {
    ...(query.building ? { building: { code: query.building as never } } : {}),
    ...(query.building && query.floor ? { floor: { code: query.floor } } : {}),
  };
  const categoryFilter: Prisma.TenantWhereInput = query.category ? { category: { slug: query.category } } : {};

  const where: Prisma.TenantWhereInput = { AND: [base, placement, categoryFilter] };

  const [rows, total, categoryCounts, buildingCounts, floorCounts] = await Promise.all([
    db.tenant.findMany({
      where,
      select: SELECT,
      orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    db.tenant.count({ where }),
    // Facets ignore their own filter so the user can still switch to a sibling value.
    db.tenant.groupBy({ by: ["categoryId"], where: { AND: [base, placement] }, _count: { _all: true } }),
    db.tenant.groupBy({ by: ["buildingId"], where: { AND: [base, categoryFilter] }, _count: { _all: true } }),
    query.building
      ? db.tenant.groupBy({ by: ["floorId"], where: { AND: [base, categoryFilter, { building: { code: query.building as never } }] }, _count: { _all: true } })
      : Promise.resolve([]),
  ]);

  const categoryIds = categoryCounts.map((c) => c.categoryId).filter((id): id is string => !!id);
  const buildingIds = buildingCounts.map((b) => b.buildingId).filter((id): id is string => !!id);
  const [categories, buildings, floors] = await Promise.all([
    db.category.findMany({ where: { id: { in: categoryIds } }, orderBy: { sortOrder: "asc" } }),
    db.building.findMany({ where: { id: { in: buildingIds } }, orderBy: { sortOrder: "asc" } }),
    query.building
      ? db.floor.findMany({ where: { building: { code: query.building as never } }, orderBy: { sortOrder: "asc" } })
      : Promise.resolve([]),
  ]);

  const categoryFacets: Facet[] = categories.map((c) => ({
    key: c.slug,
    label: localize("name", c, query.locale) ?? c.nameEn,
    iconKey: c.iconKey,
    count: categoryCounts.find((x) => x.categoryId === c.id)?._count._all ?? 0,
  }));
  const buildingFacets: Facet[] = buildings.map((b) => ({
    key: b.code,
    label: b.shortName,
    count: buildingCounts.find((x) => x.buildingId === b.id)?._count._all ?? 0,
  }));
  const floorFacets: Facet[] = floors.map((f) => ({
    key: f.code,
    label: f.code,
    count: floorCounts.find((x) => x.floorId === f.id)?._count._all ?? 0,
  }));

  return {
    items: rows.map((r) => toCard(r, query.locale)),
    total,
    page: query.page,
    pageSize: query.pageSize,
    categories: categoryFacets,
    buildings: buildingFacets,
    floors: floorFacets,
  };
});

export const getTenantDetail = cachedQuery(
  "tenant-detail",
  ["tenants", "buildings"],
  async (slug: string, scope: DirectoryScope, locale: string): Promise<TenantDetail | null> => {
    const db = getDb();
    const row = await db.tenant.findFirst({
      where: { slug, isActive: true, tenantType: { in: typesFor(scope) } },
      select: {
        ...SELECT,
        coverImageUrl: true,
        galleryUrls: true,
        descriptionEn: true,
        descriptionTet: true,
        descriptionPt: true,
        descriptionId: true,
        phone: true,
        whatsapp: true,
        email: true,
        website: true,
        instagram: true,
        facebook: true,
        categoryId: true,
      },
    });
    if (!row) return null;

    const related = row.categoryId
      ? await db.tenant.findMany({
          where: { isActive: true, categoryId: row.categoryId, id: { not: row.id } },
          select: SELECT,
          orderBy: [{ isFeatured: "desc" }, { sortOrder: "asc" }],
          take: 6,
        })
      : [];

    return {
      ...toCard(row, locale),
      coverImageUrl: row.coverImageUrl,
      galleryUrls: row.galleryUrls,
      description: localize("description", row, locale),
      phone: row.phone,
      whatsapp: row.whatsapp,
      email: row.email,
      website: row.website,
      instagram: row.instagram,
      facebook: row.facebook,
      related: related.map((r) => toCard(r, locale)),
    };
  },
);

export const listFeaturedTenants = cachedQuery("featured-tenants", ["tenants"], async (limit: number, locale: string): Promise<TenantCard[]> => {
  const rows = await getDb().tenant.findMany({
    where: { isActive: true, isFeatured: true },
    select: SELECT,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    take: limit,
  });
  return rows.map((r) => toCard(r, locale));
});

/** Tenants by slug, in the requested order (used for the "key anchors" strip). */
export const listTenantsBySlugs = cachedQuery("tenants-by-slug", ["tenants"], async (slugs: string[], locale: string): Promise<TenantCard[]> => {
  const rows = await getDb().tenant.findMany({ where: { slug: { in: slugs }, isActive: true }, select: SELECT });
  return slugs.flatMap((s) => rows.filter((r) => r.slug === s)).map((r) => toCard(r, locale));
});

import "server-only";
import { Prisma, type TenantType } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { escapeLike } from "@/lib/sanitize";
import type { SearchQuery, SearchType } from "@/lib/validation/public";

/**
 * Unified search for the header search bar and Cmd/Ctrl+K palette.
 *
 * Matching = PostgreSQL pg_trgm similarity (typo tolerant: "burgr kng" finds
 * "Burger King") OR a case-insensitive substring match (short queries like "bk",
 * partial words). Only things a visitor may see are searched: active tenants,
 * PUBLISHED events that have not expired, OPEN vacancies whose deadline has not passed.
 */

export interface SearchHit {
  id: string;
  group: SearchType;
  slug: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  /** Locale-less path; the client prefixes the active locale. */
  href: string;
  score: number;
}

export interface SearchResults {
  query: string;
  total: number;
  groups: Partial<Record<SearchType, SearchHit[]>>;
}

const TENANT_GROUPS: Record<"stores" | "dining" | "corporate", TenantType[]> = {
  stores: ["RETAIL", "BANK_ATM", "HOTEL_VENUE"],
  dining: ["DINING"],
  corporate: ["CORPORATE", "EMBASSY"],
};

type Localized = { En: string | null; Tet: string | null; Pt: string | null; Id: string | null };

function pick(locale: string, value: Localized): string | null {
  const key = (locale.charAt(0).toUpperCase() + locale.slice(1)) as keyof Localized;
  return value[key] || value.En || null;
}

interface TenantRow {
  id: string;
  slug: string;
  name: string;
  legalName: string | null;
  logoUrl: string | null;
  categoryEn: string | null;
  categoryTet: string | null;
  categoryPt: string | null;
  categoryId: string | null;
  score: number;
}

async function searchTenants(
  q: string,
  like: string,
  prefix: string,
  group: keyof typeof TENANT_GROUPS,
  limit: number,
  locale: string,
): Promise<SearchHit[]> {
  const types: string[] = TENANT_GROUPS[group];
  const rows = await getDb().$queryRaw<TenantRow[]>(Prisma.sql`
    SELECT t.id, t.slug, t.name, t."legalName", t."logoUrl",
           c."nameEn" AS "categoryEn", c."nameTet" AS "categoryTet",
           c."namePt" AS "categoryPt", c."nameId" AS "categoryId",
           GREATEST(
             similarity(unaccent(t.name), unaccent(${q}::text)),
             similarity(unaccent(COALESCE(t."legalName", '')), unaccent(${q}::text))
           )::float8 AS score
    FROM "Tenant" t
    LEFT JOIN "Category" c ON c.id = t."categoryId"
    WHERE t."isActive" = true
      AND t."tenantType"::text = ANY(${types})
      AND (unaccent(t.name) % unaccent(${q}::text)
           OR unaccent(t.name) ILIKE unaccent(${like}::text)
           OR unaccent(COALESCE(t."legalName", '')) ILIKE unaccent(${like}::text))
    ORDER BY (unaccent(t.name) ILIKE unaccent(${prefix}::text)) DESC, score DESC, t."isFeatured" DESC, t."sortOrder" ASC
    LIMIT ${limit}
  `);

  const hrefBase = group === "corporate" ? "/corporate" : "/stores";
  return rows.map((r) => ({
    id: r.id,
    group,
    slug: r.slug,
    title: r.name,
    subtitle: pick(locale, { En: r.categoryEn, Tet: r.categoryTet, Pt: r.categoryPt, Id: r.categoryId }),
    imageUrl: r.logoUrl,
    href: `${hrefBase}/${r.slug}`,
    score: r.score,
  }));
}

interface EventRow {
  id: string;
  slug: string;
  titleEn: string;
  titleTet: string | null;
  titlePt: string | null;
  titleId: string | null;
  summaryEn: string | null;
  summaryTet: string | null;
  summaryPt: string | null;
  summaryId: string | null;
  posterUrl: string | null;
  score: number;
}

async function searchEvents(q: string, like: string, prefix: string, limit: number, locale: string): Promise<SearchHit[]> {
  const rows = await getDb().$queryRaw<EventRow[]>(Prisma.sql`
    SELECT e.id, e.slug, e."titleEn", e."titleTet", e."titlePt", e."titleId",
           e."summaryEn", e."summaryTet", e."summaryPt", e."summaryId", e."posterUrl",
           GREATEST(
             similarity(unaccent(e."titleEn"), unaccent(${q}::text)),
             similarity(unaccent(COALESCE(e."titleTet", '')), unaccent(${q}::text)),
             similarity(unaccent(COALESCE(e."titlePt", '')), unaccent(${q}::text)),
             similarity(unaccent(COALESCE(e."titleId", '')), unaccent(${q}::text))
           )::float8 AS score
    FROM "EventPromo" e
    WHERE e.status = 'PUBLISHED'
      AND (e."expiresAt" IS NULL OR e."expiresAt" > now())
      AND (unaccent(e."titleEn") % unaccent(${q}::text)
           OR unaccent(e."titleEn") ILIKE unaccent(${like}::text)
           OR unaccent(COALESCE(e."titleTet", '')) ILIKE unaccent(${like}::text)
           OR unaccent(COALESCE(e."titlePt", '')) ILIKE unaccent(${like}::text)
           OR unaccent(COALESCE(e."titleId", '')) ILIKE unaccent(${like}::text))
    ORDER BY (unaccent(e."titleEn") ILIKE unaccent(${prefix}::text)) DESC, score DESC, e."isFeatured" DESC
    LIMIT ${limit}
  `);

  return rows.map((r) => ({
    id: r.id,
    group: "events" as const,
    slug: r.slug,
    title: pick(locale, { En: r.titleEn, Tet: r.titleTet, Pt: r.titlePt, Id: r.titleId }) ?? r.titleEn,
    subtitle: pick(locale, { En: r.summaryEn, Tet: r.summaryTet, Pt: r.summaryPt, Id: r.summaryId }),
    imageUrl: r.posterUrl,
    href: `/happenings/${r.slug}`,
    score: r.score,
  }));
}

interface JobRow {
  id: string;
  slug: string;
  title: string;
  department: string;
  location: string;
  score: number;
}

async function searchJobs(q: string, like: string, prefix: string, limit: number): Promise<SearchHit[]> {
  const rows = await getDb().$queryRaw<JobRow[]>(Prisma.sql`
    SELECT v.id, v.slug, v.title, c."nameEn" AS department, v.location::text AS location,
           similarity(unaccent(v.title), unaccent(${q}::text))::float8 AS score
    FROM "JobVacancy" v
    JOIN "Category" c ON c.id = v."departmentId"
    WHERE v.status = 'OPEN'
      AND (v."deadlineAt" IS NULL OR v."deadlineAt" > now())
      AND (unaccent(v.title) % unaccent(${q}::text)
           OR unaccent(v.title) ILIKE unaccent(${like}::text)
           OR unaccent(c."nameEn") ILIKE unaccent(${like}::text))
    ORDER BY (unaccent(v.title) ILIKE unaccent(${prefix}::text)) DESC, score DESC, v."sortOrder" ASC
    LIMIT ${limit}
  `);

  return rows.map((r) => ({
    id: r.id,
    group: "jobs" as const,
    slug: r.slug,
    title: r.title,
    subtitle: `${r.department} · ${r.location === "HERA" ? "Hera" : "Dili"}`,
    imageUrl: null,
    href: `/careers/${r.slug}`,
    score: r.score,
  }));
}

export async function search(query: SearchQuery): Promise<SearchResults> {
  const q = query.q.toLowerCase();
  const like = `%${escapeLike(q)}%`;
  const prefix = `${escapeLike(q)}%`;
  const { limit, locale } = query;

  const wanted = new Set(query.types);
  const tasks: Promise<[SearchType, SearchHit[]]>[] = [];

  for (const group of ["stores", "dining", "corporate"] as const) {
    if (wanted.has(group)) {
      tasks.push(searchTenants(q, like, prefix, group, limit, locale).then((hits) => [group, hits]));
    }
  }
  if (wanted.has("events")) tasks.push(searchEvents(q, like, prefix, limit, locale).then((h) => ["events", h]));
  if (wanted.has("jobs")) tasks.push(searchJobs(q, like, prefix, limit).then((h) => ["jobs", h]));

  const groups: SearchResults["groups"] = {};
  let total = 0;
  for (const [group, hits] of await Promise.all(tasks)) {
    groups[group] = hits;
    total += hits.length;
  }
  return { query: query.q, total, groups };
}

/** Anonymous record used for the admin "top searched keywords" chart. */
export async function logSearch(query: SearchQuery, resultCount: number): Promise<void> {
  try {
    await getDb().searchLog.create({
      data: { query: query.q.toLowerCase().slice(0, 100), resultCount, locale: query.locale },
    });
  } catch (error) {
    console.error("[search] could not log query:", error);
  }
}

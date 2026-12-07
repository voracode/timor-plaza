/**
 * Idempotent seed for Timor Plaza — Dili Central.
 *
 *   npm run db:seed                 → create anything that is missing, never overwrite edits
 *   SEED_FORCE=1 npm run db:seed    → also overwrite existing rows with the seed values
 *
 * Re-running is always safe: rows are matched by their natural keys
 * (building code, category kind+slug, tenant/event/vacancy slug, setting key).
 * Any logo file dropped in public/assets/logos/{stores,corporate}/<slug>.* is
 * linked to its tenant on every run.
 *
 * Staff users are NOT seeded here — create the first SUPER_ADMIN with
 * `npm run admin:create` (Phase 2) so no default password ever exists.
 */
import "dotenv/config";
import { existsSync } from "node:fs";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import {
  allTenants,
  buildings,
  categories,
  events,
  siteSettings,
  vacancies,
  vacancySlug,
} from "./seed-data";

const FORCE = process.env.SEED_FORCE === "1";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

/** `update` payload: empty (keep admin edits) unless SEED_FORCE=1. */
const onUpdate = <T extends object>(data: T): T | Record<string, never> =>
  FORCE ? data : {};

const LOGO_EXTENSIONS = ["svg", "png", "webp", "jpg"] as const;

function findLogo(folder: "stores" | "corporate", slug: string): string | null {
  for (const ext of LOGO_EXTENSIONS) {
    const file = path.join(process.cwd(), "public", "assets", "logos", folder, `${slug}.${ext}`);
    if (existsSync(file)) return `/assets/logos/${folder}/${slug}.${ext}`;
  }
  return null;
}

async function main() {
  const startedAt = Date.now();
  console.log(`Seeding Timor Plaza${FORCE ? " (SEED_FORCE: overwriting existing rows)" : ""}…`);

  // ── Buildings & floors ────────────────────────────────────────────────────
  const buildingIds = new Map<string, string>();
  const floorIds = new Map<string, string>(); // `${buildingCode}:${floorCode}`

  for (const b of buildings) {
    const data = {
      slug: b.slug,
      name: b.name,
      shortName: b.shortName,
      mapRegionId: b.mapRegionId,
      sortOrder: b.sortOrder,
      descriptionEn: b.descriptionEn ?? null,
    };
    const building = await prisma.building.upsert({
      where: { code: b.code },
      create: { code: b.code, ...data },
      update: onUpdate(data),
    });
    buildingIds.set(b.code, building.id);

    for (const [index, f] of b.floors.entries()) {
      const floor = await prisma.floor.upsert({
        where: { buildingId_code: { buildingId: building.id, code: f.code } },
        create: { buildingId: building.id, code: f.code, name: f.name, sortOrder: index },
        update: onUpdate({ name: f.name, sortOrder: index }),
      });
      floorIds.set(`${b.code}:${f.code}`, floor.id);
    }
  }

  // ── Categories ────────────────────────────────────────────────────────────
  const categoryIds = new Map<string, string>(); // `${kind}:${slug}`
  for (const [index, c] of categories.entries()) {
    const data = {
      nameEn: c.nameEn,
      nameTet: c.nameTet,
      namePt: c.namePt,
      nameId: c.nameId,
      iconKey: c.iconKey,
      sortOrder: index,
    };
    const category = await prisma.category.upsert({
      where: { kind_slug: { kind: c.kind, slug: c.slug } },
      create: { kind: c.kind, slug: c.slug, ...data },
      update: onUpdate(data),
    });
    categoryIds.set(`${c.kind}:${c.slug}`, category.id);
  }

  // ── Tenants (retail, dining, corporate, embassies) ───────────────────────
  let logosLinked = 0;
  for (const [index, t] of allTenants.entries()) {
    const categoryId = categoryIds.get(`${t.categoryKind}:${t.categorySlug}`);
    if (!categoryId) throw new Error(`Tenant "${t.name}": unknown category ${t.categoryKind}:${t.categorySlug}`);

    const buildingId = t.building ? buildingIds.get(t.building) : undefined;
    const floorId = t.building && t.floor ? floorIds.get(`${t.building}:${t.floor}`) : undefined;
    const folder = t.tenantType === "CORPORATE" || t.tenantType === "EMBASSY" ? "corporate" : "stores";
    const logoUrl = findLogo(folder, t.slug);

    const data: Prisma.TenantUncheckedCreateInput = {
      slug: t.slug,
      name: t.name,
      legalName: t.legalName ?? null,
      tenantType: t.tenantType,
      categoryId,
      buildingId: buildingId ?? null,
      floorId: floorId ?? null,
      descriptionEn: t.descriptionEn ?? null,
      isFeatured: t.isFeatured ?? false,
      sortOrder: index,
      logoUrl,
    };

    const tenant = await prisma.tenant.upsert({
      where: { slug: t.slug },
      create: data,
      update: onUpdate(data),
    });

    // Always link a newly dropped-in logo file, without clobbering an uploaded one.
    if (logoUrl && !tenant.logoUrl) {
      await prisma.tenant.update({ where: { id: tenant.id }, data: { logoUrl } });
    }
    if (logoUrl) logosLinked++;
  }

  // ── Events, promos & campaigns ───────────────────────────────────────────
  for (const e of events) {
    const categoryId = categoryIds.get(`EVENT:${e.categorySlug}`);
    if (!categoryId) throw new Error(`Event "${e.slug}": unknown category ${e.categorySlug}`);

    const data: Prisma.EventPromoUncheckedCreateInput = {
      slug: e.slug,
      type: e.type,
      categoryId,
      status: e.status,
      isFeatured: e.isFeatured,
      isRecurring: e.isRecurring,
      recurrenceRule: e.recurrenceRule ?? null,
      recurrenceJson: e.recurrenceJson ?? Prisma.JsonNull,
      locationText: e.locationText,
      minSpendUsd: e.minSpendUsd ? new Prisma.Decimal(e.minSpendUsd) : null,
      titleEn: e.titleEn,
      titleTet: e.titleTet,
      titlePt: e.titlePt,
      titleId: e.titleId,
      summaryEn: e.summaryEn,
      summaryTet: e.summaryTet,
      summaryPt: e.summaryPt,
      summaryId: e.summaryId,
      contentEn: e.contentEn,
      contentTet: e.contentTet,
      contentPt: e.contentPt,
      contentId: e.contentId,
      publishedAt: e.status === "PUBLISHED" ? new Date() : null,
    };
    await prisma.eventPromo.upsert({
      where: { slug: e.slug },
      create: data,
      update: onUpdate(data),
    });
  }

  // ── Careers: vacancies across all 12 departments ─────────────────────────
  for (const [index, v] of vacancies.entries()) {
    const departmentId = categoryIds.get(`JOB_DEPARTMENT:${v.departmentSlug}`);
    if (!departmentId) throw new Error(`Vacancy "${v.title}": unknown department ${v.departmentSlug}`);

    const slug = vacancySlug(v);
    const data: Prisma.JobVacancyUncheckedCreateInput = {
      slug,
      title: v.title,
      departmentId,
      location: v.location ?? "DILI",
      mandarinRequired: v.mandarinRequired ?? false,
      status: "OPEN",
      sortOrder: index,
      postedAt: new Date(),
    };
    await prisma.jobVacancy.upsert({
      where: { slug },
      create: data,
      update: onUpdate(data),
    });
  }

  // ── Site settings ─────────────────────────────────────────────────────────
  for (const s of siteSettings) {
    const valueJson = s.valueJson as Prisma.InputJsonValue;
    await prisma.siteSetting.upsert({
      where: { key: s.key },
      create: { key: s.key, valueJson },
      update: onUpdate({ valueJson }),
    });
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  const [nBuildings, nCategories, nTenants, nCorporate, nEvents, nVacancies, nSettings] =
    await Promise.all([
      prisma.building.count(),
      prisma.category.count(),
      prisma.tenant.count(),
      prisma.tenant.count({ where: { tenantType: { in: ["CORPORATE", "EMBASSY"] } } }),
      prisma.eventPromo.count(),
      prisma.jobVacancy.count(),
      prisma.siteSetting.count(),
    ]);

  console.log(
    [
      `  buildings      ${nBuildings}`,
      `  categories     ${nCategories}`,
      `  tenants        ${nTenants} (${nCorporate} corporate & diplomatic)`,
      `  events/promos  ${nEvents}`,
      `  vacancies      ${nVacancies}`,
      `  site settings  ${nSettings}`,
      `  logo files linked: ${logosLinked}`,
    ].join("\n"),
  );
  console.log(`Done in ${((Date.now() - startedAt) / 1000).toFixed(1)}s.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

import "server-only";
import { type Prisma, type TenantType } from "@/generated/prisma/client";
import { writeAudit, type DbClient } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { can } from "@/lib/rbac";
import { slugify } from "@/lib/slug";
import { deletePublicFileByUrl, getStorage, newStorageKey } from "@/lib/storage";
import { validateUpload } from "@/lib/upload-validation";
import { readLogoZip, ZipLimitError } from "@/lib/zip";
import type { z } from "zod";
import type { tenantCreateSchema, tenantListQuerySchema, tenantUpdateSchema } from "@/lib/validation/admin";
import { compact, containsAny, jsonOrNull, paging, toPage, uniqueSlug, type AdminCtx } from "./context";

type TenantCreate = z.infer<typeof tenantCreateSchema>;
type TenantUpdate = z.infer<typeof tenantUpdateSchema>;
type TenantListQuery = z.infer<typeof tenantListQuerySchema>;

const CORPORATE_TYPES: TenantType[] = ["CORPORATE", "EMBASSY"];
const STORE_TYPES: TenantType[] = ["RETAIL", "DINING", "BANK_ATM", "HOTEL_VENUE"];

const LIST_INCLUDE = {
  category: { select: { id: true, nameEn: true, iconKey: true } },
  building: { select: { id: true, shortName: true, code: true } },
  floor: { select: { id: true, code: true } },
} satisfies Prisma.TenantInclude;

// ─── Reads ───────────────────────────────────────────────────────────────────

export async function listTenants(query: TenantListQuery) {
  const where: Prisma.TenantWhereInput = {
    ...(query.type ? { tenantType: query.type } : {}),
    ...(query.group ? { tenantType: { in: query.group === "corporate" ? CORPORATE_TYPES : STORE_TYPES } } : {}),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.buildingId ? { buildingId: query.buildingId } : {}),
    ...(query.featured ? { isFeatured: query.featured === "true" } : {}),
    ...(query.active ? { isActive: query.active === "true" } : {}),
    ...containsAny(query.q, ["name", "legalName", "slug"] as const),
  };
  const db = getDb();
  const [items, total] = await Promise.all([
    db.tenant.findMany({ where, include: LIST_INCLUDE, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], ...paging(query) }),
    db.tenant.count({ where }),
  ]);
  return toPage(items, total, query);
}

export async function getTenant(id: string) {
  const tenant = await getDb().tenant.findUnique({ where: { id }, include: LIST_INCLUDE });
  if (!tenant) throw Errors.notFound("Tenant");
  return tenant;
}

// ─── Relation checks ─────────────────────────────────────────────────────────

/** Category kind must fit the tenant type; a floor must belong to the chosen building. */
async function assertRefs(
  db: DbClient,
  data: { tenantType?: TenantType; categoryId?: string | null; buildingId?: string | null; floorId?: string | null },
  current?: { tenantType: TenantType; buildingId: string | null },
) {
  const type = data.tenantType ?? current?.tenantType;

  if (data.categoryId) {
    const category = await db.category.findUnique({ where: { id: data.categoryId }, select: { kind: true } });
    if (!category) throw Errors.validation({ categoryId: ["Unknown category"] });
    const corporate = type !== undefined && CORPORATE_TYPES.includes(type);
    const kindOk = corporate ? category.kind === "CORPORATE" : category.kind === "RETAIL" || category.kind === "DINING";
    if (!kindOk) throw Errors.validation({ categoryId: ["This category does not fit the tenant type"] });
  }
  if (data.buildingId) {
    const building = await db.building.findUnique({ where: { id: data.buildingId }, select: { id: true } });
    if (!building) throw Errors.validation({ buildingId: ["Unknown building"] });
  }
  if (data.floorId) {
    const floor = await db.floor.findUnique({ where: { id: data.floorId }, select: { buildingId: true } });
    if (!floor) throw Errors.validation({ floorId: ["Unknown floor"] });
    const buildingId = data.buildingId !== undefined ? data.buildingId : current?.buildingId;
    if (floor.buildingId !== buildingId) throw Errors.validation({ floorId: ["This floor is not in the selected building"] });
  }
}

// ─── Writes ──────────────────────────────────────────────────────────────────

export async function createTenant(ctx: AdminCtx, input: TenantCreate) {
  const db = getDb();
  return db.$transaction(async (tx) => {
    await assertRefs(tx, input);
    const slug = input.slug ?? (await uniqueSlug(input.name, async (s) => !!(await tx.tenant.findUnique({ where: { slug: s }, select: { id: true } })), "tenant"));

    const { openingHoursJson, ...rest } = input;
    const tenant = await tx.tenant.create({
      data: { ...rest, slug, openingHoursJson: jsonOrNull(openingHoursJson) },
      include: LIST_INCLUDE,
    });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "CREATE", entityType: "Tenant", entityId: tenant.id, after: tenant, meta: ctx.meta });
    return tenant;
  });
}

export async function updateTenant(ctx: AdminCtx, id: string, input: TenantUpdate) {
  const keys = Object.keys(compact(input));
  if (keys.length === 0) throw Errors.badRequest("Nothing to update");

  // Marketing may flag featured tenants but nothing else; everything else needs tenant:update.
  const featuredOnly = keys.every((k) => k === "isFeatured");
  const allowed = featuredOnly ? can(ctx.actor.role, "tenant:feature") || can(ctx.actor.role, "tenant:update") : can(ctx.actor.role, "tenant:update");
  if (!allowed) throw Errors.forbidden();

  return getDb().$transaction(async (tx) => {
    const before = await tx.tenant.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Tenant");
    await assertRefs(tx, input, before);

    const { openingHoursJson, ...rest } = input;
    const data: Prisma.TenantUncheckedUpdateInput = { ...compact(rest), openingHoursJson: jsonOrNull(openingHoursJson) };
    const after = await tx.tenant.update({ where: { id }, data, include: LIST_INCLUDE });

    await writeAudit(tx, { actorId: ctx.actor.id, action: "UPDATE", entityType: "Tenant", entityId: id, before, after, meta: ctx.meta });
    return after;
  });
}

export async function deleteTenant(ctx: AdminCtx, id: string) {
  const removed = await getDb().$transaction(async (tx) => {
    const before = await tx.tenant.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Tenant");
    await tx.tenant.delete({ where: { id } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "Tenant", entityId: id, before, meta: ctx.meta });
    return before;
  });
  // After commit: remove uploaded files this tenant owned.
  await Promise.all([removed.logoUrl, removed.coverImageUrl, ...removed.galleryUrls].map(deletePublicFileByUrl));
}

// ─── Logos ───────────────────────────────────────────────────────────────────

interface LogoSource {
  name: string;
  type: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

/** Validate + store one logo and point the tenant at it. Returns the new URL. */
async function applyLogo(ctx: AdminCtx, tenant: { id: string; slug: string; logoUrl: string | null }, file: LogoSource): Promise<string> {
  const validated = await validateUpload(file, "logo");
  const storage = getStorage();
  const key = newStorageKey("tenants/logos", tenant.slug, validated.ext);
  await storage.put({ bucket: "public", key, body: validated.buffer, contentType: validated.contentType });
  const url = storage.publicUrl(key);

  try {
    await getDb().$transaction(async (tx) => {
      await tx.tenant.update({ where: { id: tenant.id }, data: { logoUrl: url } });
      await writeAudit(tx, {
        actorId: ctx.actor.id,
        action: "UPDATE",
        entityType: "Tenant",
        entityId: tenant.id,
        before: { logoUrl: tenant.logoUrl },
        after: { logoUrl: url },
        meta: ctx.meta,
      });
    });
  } catch (error) {
    await storage.delete("public", key).catch(() => undefined);
    throw error;
  }

  await deletePublicFileByUrl(tenant.logoUrl); // replace, don't accumulate
  return url;
}

export async function setTenantLogo(ctx: AdminCtx, id: string, file: File) {
  const tenant = await getDb().tenant.findUnique({ where: { id }, select: { id: true, slug: true, logoUrl: true } });
  if (!tenant) throw Errors.notFound("Tenant");
  return { logoUrl: await applyLogo(ctx, tenant, file) };
}

export interface BulkLogoReport {
  updated: { file: string; tenant: string; slug: string; url: string }[];
  skipped: { file: string; reason: string }[];
}

/**
 * Bulk logo upload. Each file is matched to a tenant by its file name
 * (`burger-king.svg` → tenant slug `burger-king`; the tenant's slugified name
 * also matches). `files` may mix images and ZIP archives of images.
 */
export async function bulkTenantLogos(ctx: AdminCtx, files: File[]): Promise<BulkLogoReport> {
  const report: BulkLogoReport = { updated: [], skipped: [] };

  // Flatten ZIPs into individual image entries.
  const queue: LogoSource[] = [];
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      try {
        const { entries, skipped } = readLogoZip(new Uint8Array(await file.arrayBuffer()));
        report.skipped.push(...skipped.map((s) => ({ file: `${file.name}/${s.name}`, reason: s.reason })));
        for (const e of entries) {
          const data = Uint8Array.from(e.data);
          queue.push({ name: e.name, type: "", size: data.length, arrayBuffer: async () => data.buffer as ArrayBuffer });
        }
      } catch (error) {
        if (error instanceof ZipLimitError) throw Errors.badRequest(error.message);
        throw error;
      }
    } else {
      queue.push(file);
    }
  }
  if (queue.length > 200) throw Errors.badRequest("Too many files (max 200 per upload)");

  const tenants = await getDb().tenant.findMany({ select: { id: true, slug: true, name: true, logoUrl: true } });
  const byKey = new Map<string, (typeof tenants)[number]>();
  for (const t of tenants) {
    byKey.set(t.slug, t);
    if (!byKey.has(slugify(t.name))) byKey.set(slugify(t.name), t);
  }

  const used = new Set<string>();
  for (const file of queue) {
    const stem = slugify(file.name.replace(/\.[^.]+$/, ""));
    const tenant = byKey.get(stem);
    if (!tenant) {
      report.skipped.push({ file: file.name, reason: "no tenant with this slug" });
      continue;
    }
    if (used.has(tenant.id)) {
      report.skipped.push({ file: file.name, reason: `another file already matched ${tenant.slug}` });
      continue;
    }
    try {
      const url = await applyLogo(ctx, tenant, file);
      used.add(tenant.id);
      report.updated.push({ file: file.name, tenant: tenant.name, slug: tenant.slug, url });
    } catch (error) {
      report.skipped.push({ file: file.name, reason: error instanceof Error ? error.message : "failed" });
    }
  }
  return report;
}

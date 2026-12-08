import "server-only";
import { listBuildings, listCategories } from "@/server/admin/buildings";
import type { getTenant } from "@/server/admin/tenants";
import type { BuildingOption, CategoryOption, TenantFormData } from "./tenant-types";

/** Buildings (with floors) and the tenant-relevant categories, shaped for the form's dropdowns. */
export async function loadPlacementOptions(): Promise<{ buildings: BuildingOption[]; categories: CategoryOption[] }> {
  const [buildings, categories] = await Promise.all([listBuildings(), listCategories()]);
  return {
    buildings: buildings.map((b) => ({
      id: b.id,
      name: b.name,
      shortName: b.shortName,
      floors: b.floors.map((f) => ({ id: f.id, code: f.code, name: f.name })),
    })),
    categories: categories.filter((c) => c.kind === "RETAIL" || c.kind === "DINING" || c.kind === "CORPORATE").map((c) => ({ id: c.id, kind: c.kind, nameEn: c.nameEn })),
  };
}

export function toFormData(t: Awaited<ReturnType<typeof getTenant>>): TenantFormData {
  return {
    id: t.id,
    name: t.name,
    slug: t.slug,
    legalName: t.legalName,
    tenantType: t.tenantType,
    categoryId: t.categoryId,
    categoryName: t.category?.nameEn ?? null,
    buildingId: t.buildingId,
    floorId: t.floorId,
    unitNumber: t.unitNumber,
    logoUrl: t.logoUrl,
    descriptionEn: t.descriptionEn,
    descriptionTet: t.descriptionTet,
    descriptionPt: t.descriptionPt,
    descriptionId: t.descriptionId,
    openingHoursJson: t.openingHoursJson,
    phone: t.phone,
    whatsapp: t.whatsapp,
    email: t.email,
    website: t.website,
    instagram: t.instagram,
    facebook: t.facebook,
    isFeatured: t.isFeatured,
    isActive: t.isActive,
    sortOrder: t.sortOrder,
  };
}

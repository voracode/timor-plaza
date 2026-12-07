import type {
  BuildingCode,
  CategoryKind,
  TenantType,
} from "../../src/generated/prisma/client";

export interface BuildingSeed {
  code: BuildingCode;
  slug: string;
  name: string;
  shortName: string;
  mapRegionId: string;
  sortOrder: number;
  descriptionEn?: string;
  floors: { code: string; name: string }[];
}

export interface CategorySeed {
  kind: CategoryKind;
  slug: string;
  nameEn: string;
  nameTet: string;
  namePt: string;
  nameId: string;
  /** lucide-react icon name */
  iconKey: string;
}

export interface TenantSeed {
  /** Defaults to slugify(name). Must be unique across ALL tenants. */
  slug?: string;
  name: string;
  legalName?: string;
  tenantType: TenantType;
  categoryKind: CategoryKind;
  categorySlug: string;
  building?: BuildingCode;
  floor?: string;
  descriptionEn?: string;
  isFeatured?: boolean;
}

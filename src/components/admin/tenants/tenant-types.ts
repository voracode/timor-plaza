/** Shared, dependency-free constants and DTOs for the directory admin (safe in server and client code). */

export const TENANT_TYPES = ["RETAIL", "DINING", "BANK_ATM", "HOTEL_VENUE", "CORPORATE", "EMBASSY"] as const;
export type TenantTypeValue = (typeof TENANT_TYPES)[number];

export const TENANT_TYPE_LABELS: Record<TenantTypeValue, string> = {
  RETAIL: "Retail store",
  DINING: "Dining",
  BANK_ATM: "Bank / ATM",
  HOTEL_VENUE: "Hotel / venue",
  CORPORATE: "Corporate office",
  EMBASSY: "Embassy",
};

export const TENANT_TYPE_OPTIONS = TENANT_TYPES.map((value) => ({ value, label: TENANT_TYPE_LABELS[value] }));

export function isTenantType(value: string): value is TenantTypeValue {
  return (TENANT_TYPES as readonly string[]).includes(value);
}

/** Corporate offices and embassies take CORPORATE categories; everything else takes RETAIL / DINING ones. */
export function isCorporateType(type: string): boolean {
  return type === "CORPORATE" || type === "EMBASSY";
}

export function categoryFitsType(kind: string, type: string): boolean {
  return isCorporateType(type) ? kind === "CORPORATE" : kind === "RETAIL" || kind === "DINING";
}

export const CATEGORY_KIND_LABELS: Record<string, string> = {
  RETAIL: "Retail",
  DINING: "Dining",
  CORPORATE: "Corporate",
  EVENT: "Events",
  JOB_DEPARTMENT: "Job departments",
};

export interface FloorOption {
  id: string;
  code: string;
  name: string;
}

export interface BuildingOption {
  id: string;
  name: string;
  shortName: string;
  floors: FloorOption[];
}

export interface CategoryOption {
  id: string;
  kind: string;
  nameEn: string;
}

/** A tenant as the edit form needs it (plain values only, so it crosses the server/client boundary). */
export interface TenantFormData {
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  tenantType: TenantTypeValue;
  categoryId: string | null;
  /** Shown if the tenant's category is no longer in the active list. */
  categoryName: string | null;
  buildingId: string | null;
  floorId: string | null;
  unitNumber: string | null;
  logoUrl: string | null;
  descriptionEn: string | null;
  descriptionTet: string | null;
  descriptionPt: string | null;
  descriptionId: string | null;
  openingHoursJson: unknown;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
}

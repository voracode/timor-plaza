import type { MoneyInput } from "@/lib/format";

/** Plain-data shapes shared by the leasing pages (server pages build them, client forms consume them). */

export const SPACE_TYPES = ["RETAIL", "OFFICE", "ATRIUM_BOOTH", "WAREHOUSE"] as const;
export type SpaceType = (typeof SPACE_TYPES)[number];

export const SPACE_STATUSES = ["AVAILABLE", "RESERVED", "LEASED"] as const;
export type SpaceStatus = (typeof SPACE_STATUSES)[number];

export const SPACE_TYPE_LABELS: Record<SpaceType, string> = {
  RETAIL: "Retail",
  OFFICE: "Office",
  ATRIUM_BOOTH: "Atrium booth",
  WAREHOUSE: "Warehouse",
};

export const SPACE_STATUS_LABELS: Record<SpaceStatus, string> = {
  AVAILABLE: "Available",
  RESERVED: "Reserved",
  LEASED: "Leased",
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

export interface SpaceDto {
  id: string;
  code: string;
  buildingId: string;
  floorId: string | null;
  spaceType: SpaceType;
  areaSqm: number;
  monthlyRateUsd: number;
  status: SpaceStatus;
  floorplanPdfUrl: string | null;
  amenities: string[];
  descriptionEn: string;
  descriptionTet: string;
  descriptionPt: string;
  descriptionId: string;
  isFeatured: boolean;
  /** Number of enquiries ever linked to this space (only known on the editor page). */
  inquiryCount: number;
}

/** Structural view of a Prisma `LeasingSpace` row (or the JSON the API returns for one). */
export interface SpaceRowLike {
  id: string;
  code: string;
  buildingId: string;
  floorId: string | null;
  spaceType: SpaceType;
  areaSqm: MoneyInput;
  monthlyRateUsd: MoneyInput;
  status: SpaceStatus;
  floorplanPdfUrl: string | null;
  amenities: string[];
  descriptionEn: string | null;
  descriptionTet: string | null;
  descriptionPt: string | null;
  descriptionId: string | null;
  isFeatured: boolean;
  _count?: { inquiries: number };
}

export const toNumber = (value: MoneyInput): number => Number(value.toString());

export function toSpaceDto(row: SpaceRowLike): SpaceDto {
  return {
    id: row.id,
    code: row.code,
    buildingId: row.buildingId,
    floorId: row.floorId,
    spaceType: row.spaceType,
    areaSqm: toNumber(row.areaSqm),
    monthlyRateUsd: toNumber(row.monthlyRateUsd),
    status: row.status,
    floorplanPdfUrl: row.floorplanPdfUrl,
    amenities: row.amenities,
    descriptionEn: row.descriptionEn ?? "",
    descriptionTet: row.descriptionTet ?? "",
    descriptionPt: row.descriptionPt ?? "",
    descriptionId: row.descriptionId ?? "",
    isFeatured: row.isFeatured,
    inquiryCount: row._count?.inquiries ?? 0,
  };
}

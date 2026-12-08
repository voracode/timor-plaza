import type { OpeningHours, WeeklyRecurrence } from "@/lib/format";

/**
 * Plain, JSON-safe shapes returned by the public data layer. Dates are ISO
 * strings and money is a number (that is what survives the data cache), text
 * is already picked for the requested locale, and nothing internal (ids of
 * private rows, audit data, IPs, storage keys) is ever included.
 */

export type DirectoryScope = "stores" | "corporate";
export type DirectoryGroup = "all" | "stores" | "dining";

export interface Facet {
  key: string;
  label: string;
  count: number;
  iconKey?: string | null;
}

export interface BuildingRef {
  code: string;
  shortName: string;
  name: string;
}

export interface TenantCard {
  id: string;
  slug: string;
  name: string;
  legalName: string | null;
  tenantType: string;
  logoUrl: string | null;
  category: { slug: string; name: string; iconKey: string | null } | null;
  building: BuildingRef | null;
  floor: string | null;
  unitNumber: string | null;
  openingHours: OpeningHours | null;
  isFeatured: boolean;
}

export interface TenantDetail extends TenantCard {
  coverImageUrl: string | null;
  galleryUrls: string[];
  description: string | null;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  instagram: string | null;
  facebook: string | null;
  related: TenantCard[];
}

export interface DirectoryResult {
  items: TenantCard[];
  total: number;
  page: number;
  pageSize: number;
  categories: Facet[];
  buildings: Facet[];
  floors: Facet[];
}

export interface HappeningCard {
  id: string;
  slug: string;
  type: "EVENT" | "PROMO" | "NEWS";
  title: string;
  summary: string | null;
  posterUrl: string | null;
  bannerUrl: string | null;
  locationText: string | null;
  minSpendUsd: number | null;
  isRecurring: boolean;
  recurrenceRule: string | null;
  recurrence: WeeklyRecurrence | null;
  startsAt: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
  isFeatured: boolean;
  category: string | null;
  tenant: { slug: string; name: string } | null;
}

export interface HappeningDetail extends HappeningCard {
  /** Sanitised HTML. */
  contentHtml: string | null;
}

export interface Showtime {
  id: string;
  startsAt: string;
  hallName: string;
  ticketPriceUsd: number;
}

export interface MovieCard {
  id: string;
  slug: string;
  title: string;
  synopsis: string | null;
  posterUrl: string | null;
  trailerUrl: string | null;
  genre: string | null;
  durationMin: number | null;
  rating: string | null;
  status: "NOW_SHOWING" | "COMING_SOON";
  releaseDate: string | null;
  showtimes: Showtime[];
}

export interface VacancyCard {
  id: string;
  slug: string;
  title: string;
  location: "DILI" | "HERA";
  employmentType: "FULL_TIME" | "PART_TIME" | "CONTRACT";
  mandarinRequired: boolean;
  deadlineAt: string | null;
  postedAt: string | null;
  departmentSlug: string;
  departmentName: string;
}

export interface VacancyDetail extends VacancyCard {
  salaryMinUsd: number | null;
  salaryMaxUsd: number | null;
  descriptionHtml: string | null;
  requirementsHtml: string | null;
}

export interface DepartmentGroup {
  slug: string;
  name: string;
  iconKey: string | null;
  vacancies: VacancyCard[];
}

export interface SpaceCard {
  id: string;
  code: string;
  spaceType: "RETAIL" | "OFFICE" | "ATRIUM_BOOTH" | "WAREHOUSE";
  status: "AVAILABLE" | "RESERVED" | "LEASED";
  areaSqm: number;
  monthlyRateUsd: number;
  ratePerSqmUsd: number;
  building: BuildingRef;
  floor: string | null;
  floorplanPdfUrl: string | null;
  amenities: string[];
  description: string | null;
  isFeatured: boolean;
}

export interface BuildingSummary extends BuildingRef {
  slug: string;
  mapRegionId: string | null;
  tenantCount: number;
  floors: { code: string; name: string }[];
}

export interface PublicSettings {
  contact: { phone: string; whatsapp: string; hrEmail: string };
  address: { street: string; district: string; city: string; country: string; landmark: string | null; operator: string; group: string };
  social: { facebook: { handle: string; label: string }; instagram: string[]; youtube: string[] };
  openingHours: { mall: OpeningHours | null };
  videos: { aboutYoutubeId: string | null; careersYoutubeId: string | null };
  hero: { slides: { kind: "event" | "banner"; slug?: string; imageUrl?: string }[]; autoplayMs: number };
}

export interface HomeData {
  counts: { dining: number; stores: number; corporate: number; happenings: number; nowShowing: number; vacancies: number; availableSpaces: number };
  heroEvents: HappeningCard[];
  news: HappeningCard[];
  featuredTenants: TenantCard[];
  upcoming: HappeningCard[];
}

/**
 * URL <-> filter state for the directories. Filters live in the query string
 * (`/stores?group=dining&building=TIMOR_PLAZA_MALL&floor=L1&page=2`), so every
 * filtered view is a normal, shareable, crawlable link and works without JS.
 */

export const BUILDING_CODES = [
  "TIMOR_PLAZA_MALL",
  "TIMOR_PLAZA_HOTEL",
  "CBD_1",
  "CBD_2",
  "CBD_3",
  "CBD_4",
  "CBD_10",
  "HERA_PROJECT",
] as const;
export type BuildingCodeValue = (typeof BUILDING_CODES)[number];

export type DirectoryGroupValue = "all" | "stores" | "dining";

export interface DirectoryParams {
  group: DirectoryGroupValue;
  q: string;
  category: string;
  building: BuildingCodeValue | "";
  floor: string;
  page: number;
}

export const DEFAULT_PARAMS: DirectoryParams = { group: "all", q: "", category: "", building: "", floor: "", page: 1 };

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Read and sanitise untrusted `searchParams`; anything invalid falls back to the default. */
export function parseDirectoryParams(raw: Raw): DirectoryParams {
  const group = first(raw.group);
  const building = first(raw.building);
  const category = first(raw.category) ?? "";
  const floor = (first(raw.floor) ?? "").toUpperCase();
  const page = Number(first(raw.page));

  const hasBuilding = (BUILDING_CODES as readonly string[]).includes(building ?? "");
  return {
    group: group === "stores" || group === "dining" ? group : "all",
    q: (first(raw.q) ?? "").replace(/\s+/g, " ").trim().slice(0, 60),
    category: SLUG.test(category) ? category : "",
    building: hasBuilding ? (building as BuildingCodeValue) : "",
    // A floor only makes sense inside a building.
    floor: hasBuilding && /^[A-Z0-9]{1,6}$/.test(floor) ? floor : "",
    page: Number.isInteger(page) && page >= 1 && page <= 500 ? page : 1,
  };
}

/** Build a path with the non-default params only. Changing a filter resets the page. */
export function directoryHref(base: string, current: DirectoryParams, change: Partial<DirectoryParams> = {}): string {
  const next: DirectoryParams = { ...current, ...change };
  const filterChanged = (["group", "q", "category", "building", "floor"] as const).some((k) => k in change);
  if (filterChanged && !("page" in change)) next.page = 1;
  if (change.building !== undefined && change.building !== current.building && !("floor" in change)) next.floor = "";
  if (!next.building) next.floor = "";

  const qs = new URLSearchParams();
  if (next.group !== DEFAULT_PARAMS.group) qs.set("group", next.group);
  if (next.q) qs.set("q", next.q);
  if (next.category) qs.set("category", next.category);
  if (next.building) qs.set("building", next.building);
  if (next.floor) qs.set("floor", next.floor);
  if (next.page > 1) qs.set("page", String(next.page));
  const query = qs.toString();
  return query ? `${base}?${query}` : base;
}

export function hasActiveFilters(p: DirectoryParams): boolean {
  return Boolean(p.q || p.category || p.building || p.group !== "all");
}

import type { BuildingSeed } from "./types";

/**
 * Precinct buildings. Floors are only seeded where they are known (the Mall:
 * GF / L1 / L2). Admins add floors for the other buildings in
 * Admin → Directory → Buildings & Floors.
 */
export const buildings: BuildingSeed[] = [
  {
    code: "TIMOR_PLAZA_MALL",
    slug: "timor-plaza-mall",
    name: "Timor Plaza Mall",
    shortName: "Mall",
    mapRegionId: "building-mall",
    sortOrder: 1,
    descriptionEn:
      "Dili's premier retail and lifestyle mall, opened in October 2011, with Timor Plaza Centre Court at its heart.",
    floors: [
      { code: "GF", name: "Ground Floor" },
      { code: "L1", name: "Level 1" },
      { code: "L2", name: "Level 2" },
    ],
  },
  {
    code: "TIMOR_PLAZA_HOTEL",
    slug: "timor-plaza-hotel",
    name: "Timor Plaza Hotel & Restaurant",
    shortName: "Hotel",
    mapRegionId: "building-hotel",
    sortOrder: 2,
    descriptionEn:
      "Accommodation, conventions, VIP visits and conference facilities.",
    floors: [],
  },
  {
    code: "CBD_1",
    slug: "cbd-1",
    name: "CBD 1",
    shortName: "CBD 1",
    mapRegionId: "building-cbd-1",
    sortOrder: 3,
    floors: [],
  },
  {
    code: "CBD_2",
    slug: "cbd-2",
    name: "CBD 2",
    shortName: "CBD 2",
    mapRegionId: "building-cbd-2",
    sortOrder: 4,
    floors: [],
  },
  {
    code: "CBD_3",
    slug: "cbd-3",
    name: "CBD 3",
    shortName: "CBD 3",
    mapRegionId: "building-cbd-3",
    sortOrder: 5,
    floors: [],
  },
  {
    code: "CBD_4",
    slug: "cbd-4",
    name: "CBD 4",
    shortName: "CBD 4",
    mapRegionId: "building-cbd-4",
    sortOrder: 6,
    floors: [],
  },
  {
    code: "CBD_10",
    slug: "cbd-10",
    name: "CBD 10",
    shortName: "CBD 10",
    mapRegionId: "building-cbd-10",
    sortOrder: 7,
    descriptionEn:
      "The completed CBD 10 building, part of Timor Plaza's multi-building Central Business District expansion in Dili.",
    floors: [],
  },
  {
    code: "HERA_PROJECT",
    slug: "hera-project",
    name: "Hera Project",
    shortName: "Hera",
    mapRegionId: "building-hera",
    sortOrder: 8,
    floors: [],
  },
];

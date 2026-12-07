import type { TenantSeed } from "./types";

/**
 * Retail, dining, banking-counter and venue tenants confirmed on the existing
 * Timor Plaza website.
 *
 * Building / floor are only set where they are certain (hotel, cinema, food
 * court, centre court). Everything else is assigned in Admin → Tenants, and
 * brands whose category was not stated on the old site default to
 * "Services & Lifestyle" so they can be re-categorised by the leasing team.
 *
 * Brands that also appear in the Corporate directory (banks, telcos, NWTL)
 * have a separate retail-counter entry here with a `-atm` / `-store` slug.
 *
 * To attach a logo, drop `public/assets/logos/stores/<slug>.(svg|png|webp)`
 * and re-run `npm run db:seed`.
 */
export const retailTenants: TenantSeed[] = [
  // Dining
  {
    name: "Burger King",
    tenantType: "DINING",
    categoryKind: "DINING",
    categorySlug: "dining-food-court",
    descriptionEn: "Timor-Leste's first Burger King franchise.",
    isFeatured: true,
  },
  {
    name: "Timor Plaza Food Court",
    tenantType: "DINING",
    categoryKind: "DINING",
    categorySlug: "dining-food-court",
    building: "TIMOR_PLAZA_MALL",
    isFeatured: true,
  },
  {
    name: "Chatime",
    tenantType: "DINING",
    categoryKind: "DINING",
    categorySlug: "cafes-bakery",
  },

  // Fashion & footwear
  {
    name: "Nike",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "fashion-footwear",
  },

  // Electronics & telco
  {
    name: "OPPO",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "electronics-telco",
  },
  {
    name: "Telkomcel",
    slug: "telkomcel-store",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "electronics-telco",
  },
  {
    name: "Timor Telecom",
    slug: "timor-telecom-store",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "electronics-telco",
  },
  {
    name: "Telemor",
    slug: "telemor-store",
    legalName: "Viettel Timor-Leste (Telemor)",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "electronics-telco",
  },

  // Supermarket & department store
  {
    name: "NWTL (New World Timor-Leste)",
    slug: "nwtl-supermarket",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "supermarket-department-store",
  },

  // Banking & ATM counters
  {
    name: "ANZ Bank",
    slug: "anz-bank-atm",
    tenantType: "BANK_ATM",
    categoryKind: "RETAIL",
    categorySlug: "banking-atm",
  },
  {
    name: "BNCTL",
    slug: "bnctl-bank-atm",
    legalName: "Banco Nacional de Comércio de Timor-Leste",
    tenantType: "BANK_ATM",
    categoryKind: "RETAIL",
    categorySlug: "banking-atm",
  },
  {
    name: "BNU / CGD",
    slug: "bnu-cgd-bank-atm",
    tenantType: "BANK_ATM",
    categoryKind: "RETAIL",
    categorySlug: "banking-atm",
  },
  {
    name: "Bank Mandiri",
    slug: "bank-mandiri-atm",
    tenantType: "BANK_ATM",
    categoryKind: "RETAIL",
    categorySlug: "banking-atm",
  },

  // Services & lifestyle (default bucket until re-categorised)
  {
    name: "FMCC",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "services-lifestyle",
  },
  {
    name: "Angel Tattoo",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "services-lifestyle",
  },
  {
    name: "Aurora",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "services-lifestyle",
  },
  {
    name: "Kosh",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "services-lifestyle",
  },
  {
    name: "Yomi",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "services-lifestyle",
  },

  // Entertainment, hotel & venues
  {
    name: "Timor Plaza Cinema",
    tenantType: "RETAIL",
    categoryKind: "RETAIL",
    categorySlug: "entertainment-cinema",
    building: "TIMOR_PLAZA_MALL",
    isFeatured: true,
  },
  {
    name: "Timor Plaza Centre Court",
    tenantType: "HOTEL_VENUE",
    categoryKind: "RETAIL",
    categorySlug: "entertainment-cinema",
    building: "TIMOR_PLAZA_MALL",
    descriptionEn: "A social, cultural and commercial arena at the heart of the Mall.",
    isFeatured: true,
  },
  {
    name: "Timor Plaza Hotel & Restaurant",
    tenantType: "HOTEL_VENUE",
    categoryKind: "RETAIL",
    categorySlug: "hotel-hospitality",
    building: "TIMOR_PLAZA_HOTEL",
    descriptionEn:
      "Accommodation, conventions, VIP visits and conference facilities in the heart of Dili.",
    isFeatured: true,
  },
];

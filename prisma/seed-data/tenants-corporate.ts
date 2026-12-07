import type { TenantSeed } from "./types";

type Cat = TenantSeed["categorySlug"];

function corp(
  name: string,
  categorySlug: Cat,
  extra: Partial<Omit<TenantSeed, "name" | "categorySlug" | "categoryKind">> = {},
): TenantSeed {
  return {
    name,
    categoryKind: "CORPORATE",
    categorySlug,
    tenantType: "CORPORATE",
    ...extra,
  };
}

/**
 * All 44 corporate and diplomatic tenants from the existing Corporate Offices
 * directory, in the order they were specified.
 *
 * Categories for firms whose sector is not obvious from the name fall back to
 * "Media & Professional Services"; leasing staff can re-categorise them in
 * Admin → Tenants. Building / floor are assigned there too.
 *
 * To attach a logo, drop `public/assets/logos/corporate/<slug>.(svg|png|webp)`
 * and re-run `npm run db:seed`.
 */
export const corporateTenants: TenantSeed[] = [
  corp("Bank BRI", "banking-finance", {
    legalName: "PT Bank Rakyat Indonesia (Persero) Tbk. Dili Branch",
  }),
  corp("Abreu Advogados", "legal-advisory"),
  corp("AGL", "media-professional-services"),
  corp("Tivan Pty Ltd", "media-professional-services"),
  corp("ANZ Bank", "banking-finance", { slug: "anz-bank" }),
  corp("BNCTL", "banking-finance", {
    slug: "bnctl",
    legalName: "Banco Nacional de Comércio de Timor-Leste",
  }),
  corp("C.E. King & Co.", "media-professional-services"),
  corp("De Castro Public Accountant", "legal-advisory"),
  corp("Embassy of Brunei Darussalam", "embassies-diplomatic", { tenantType: "EMBASSY" }),
  corp("Embassy of India", "embassies-diplomatic", { tenantType: "EMBASSY" }),
  corp("Embassy of the Republic of Singapore", "embassies-diplomatic", { tenantType: "EMBASSY" }),
  corp("Finder Energy", "oil-gas-energy"),
  corp("FreeBalance", "telecom-tech"),
  corp("Global Drilling", "oil-gas-energy"),
  corp("GX", "media-professional-services"),
  corp("Heineken Timor, S.A.", "healthcare-consumer-goods"),
  corp("IHH Healthcare", "healthcare-consumer-goods"),
  corp("INPEX Australia", "oil-gas-energy"),
  corp("Island Explorer", "media-professional-services"),
  corp("Island Spirit Cosmetics", "healthcare-consumer-goods"),
  corp("JP", "construction-engineering", { descriptionEn: "Construction & Engineering." }),
  corp("JLA Advogados & Consultores, Lda.", "legal-advisory"),
  corp("Kacific Broadband Satellites", "telecom-tech"),
  corp("KOICA", "international-development", {
    legalName: "Korea International Cooperation Agency",
  }),
  corp("LSCS", "media-professional-services"),
  corp("MDS Legal", "legal-advisory"),
  corp("Millennium Challenge Account Timor-Leste (MCA-TL)", "international-development", {
    slug: "mca-tl",
  }),
  corp("Miranda & Associados", "legal-advisory"),
  corp("NWTL (New World Timor-Leste)", "healthcare-consumer-goods", { slug: "nwtl-corporate" }),
  corp("PALM", "international-development", {
    legalName: "Pacific Australia Labour Mobility",
  }),
  corp("Pelican Paradise Holdings", "media-professional-services"),
  corp("Pinnacle", "media-professional-services"),
  corp("Santos", "oil-gas-energy"),
  corp("SLB (Schlumberger)", "oil-gas-energy", { slug: "slb" }),
  corp("Sentinel Security Services", "media-professional-services"),
  corp("Moris Rasik", "banking-finance"),
  corp("TSC", "media-professional-services"),
  corp("Telkomcel", "telecom-tech", { slug: "telkomcel" }),
  corp("Timor GAP E.P.", "oil-gas-energy", {
    descriptionEn: "Timor-Leste's National Oil Company.",
    isFeatured: true,
  }),
  corp("Timor Resources Pty Ltd", "oil-gas-energy"),
  corp("Timor Telecom", "telecom-tech", { slug: "timor-telecom" }),
  corp("Voice of America (VOA)", "media-professional-services", { slug: "voa" }),
  corp("Viettel Timor-Leste (Telemor)", "telecom-tech", { slug: "viettel-timor-leste-telemor" }),
  corp("Wärtsilä", "oil-gas-energy"),
];

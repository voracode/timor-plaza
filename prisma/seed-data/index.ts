import { slugify } from "../../src/lib/slug";
import { buildings } from "./buildings";
import { categories } from "./categories";
import { events } from "./events";
import { vacancies, type VacancySeed } from "./jobs";
import { siteSettings } from "./settings";
import { corporateTenants } from "./tenants-corporate";
import { retailTenants } from "./tenants-retail";
import type { TenantSeed } from "./types";

export type ResolvedTenantSeed = TenantSeed & { slug: string };

export const allTenants: ResolvedTenantSeed[] = [
  ...retailTenants,
  ...corporateTenants,
].map((t) => ({ ...t, slug: t.slug ?? slugify(t.name) }));

export const vacancySlug = (v: Pick<VacancySeed, "title">): string => slugify(v.title);

export {
  buildings,
  categories,
  corporateTenants,
  events,
  retailTenants,
  siteSettings,
  vacancies,
};

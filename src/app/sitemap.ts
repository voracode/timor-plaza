import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getDb } from "@/lib/db";
import { locales } from "@/i18n/routing";

// Built from the database on request (never at build time, so `next build` needs no DB).
export const dynamic = "force-dynamic";

const STATIC_PATHS = ["", "/about", "/stores", "/corporate", "/corporate/leasing", "/happenings", "/happenings/cinema", "/careers", "/contact"];

interface Page {
  path: string;
  lastModified?: Date;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly";
}

/** One sitemap entry per page per language, each listing all language versions (hreflang). */
function entries(page: Page): MetadataRoute.Sitemap {
  const url = (locale: string) => `${siteConfig.url}/${locale}${page.path}`;
  const languages = Object.fromEntries(locales.map((l) => [l, url(l)]));
  return locales.map((locale) => ({
    url: url(locale),
    lastModified: page.lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = getDb();
  const now = new Date();

  const [tenants, events, jobs] = await Promise.all([
    db.tenant.findMany({ where: { isActive: true }, select: { slug: true, tenantType: true, updatedAt: true } }),
    db.eventPromo.findMany({
      where: { status: "PUBLISHED", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      select: { slug: true, updatedAt: true },
    }),
    db.jobVacancy.findMany({
      where: { status: "OPEN", OR: [{ deadlineAt: null }, { deadlineAt: { gt: now } }] },
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const pages: Page[] = [
    ...STATIC_PATHS.map((path) => ({ path, priority: path === "" ? 1 : 0.8, changeFrequency: "weekly" as const })),
    ...tenants.map((t) => ({
      path: `${t.tenantType === "CORPORATE" || t.tenantType === "EMBASSY" ? "/corporate" : "/stores"}/${t.slug}`,
      lastModified: t.updatedAt,
      priority: 0.6,
      changeFrequency: "monthly" as const,
    })),
    ...events.map((e) => ({ path: `/happenings/${e.slug}`, lastModified: e.updatedAt, priority: 0.7, changeFrequency: "daily" as const })),
    ...jobs.map((j) => ({ path: `/careers/${j.slug}`, lastModified: j.updatedAt, priority: 0.6, changeFrequency: "weekly" as const })),
  ];

  return pages.flatMap(entries);
}

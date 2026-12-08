import "server-only";
import { getDb } from "@/lib/db";
import { cachedQuery } from "@/lib/public-cache";
import { listHappenings } from "./happenings";
import { listFeaturedTenants } from "./tenants";
import type { HomeData } from "./types";

/** Live counters for the three pillars + the content strips on the homepage. */
export const getHomeData = cachedQuery(
  "home",
  ["tenants", "events", "movies", "jobs", "spaces"],
  async (locale: string, heroSlugs: string[]): Promise<HomeData> => {
    const db = getDb();
    const now = new Date();

    const [dining, stores, corporate, happenings, nowShowing, vacancies, availableSpaces] = await Promise.all([
      db.tenant.count({ where: { isActive: true, tenantType: "DINING" } }),
      db.tenant.count({ where: { isActive: true, tenantType: { in: ["RETAIL", "BANK_ATM", "HOTEL_VENUE"] } } }),
      db.tenant.count({ where: { isActive: true, tenantType: { in: ["CORPORATE", "EMBASSY"] } } }),
      db.eventPromo.count({
        where: { status: "PUBLISHED", type: { in: ["EVENT", "PROMO"] }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      }),
      db.movie.count({ where: { status: "NOW_SHOWING" } }),
      db.jobVacancy.count({ where: { status: "OPEN", OR: [{ deadlineAt: null }, { deadlineAt: { gt: now } }] } }),
      db.leasingSpace.count({ where: { status: "AVAILABLE" } }),
    ]);

    const [events, news, featuredTenants] = await Promise.all([
      listHappenings(locale, "EVENT"),
      listHappenings(locale, "NEWS"),
      listFeaturedTenants(8, locale),
    ]);

    // Hero slides: the events the admin picked (in that order), else the featured ones.
    const picked = heroSlugs.flatMap((s) => events.filter((e) => e.slug === s));
    const heroEvents = picked.length ? picked : events.filter((e) => e.isFeatured).slice(0, 3);

    return {
      counts: { dining, stores, corporate, happenings, nowShowing, vacancies, availableSpaces },
      heroEvents,
      news: news.slice(0, 3),
      featuredTenants,
      upcoming: events.slice(0, 4),
    };
  },
);

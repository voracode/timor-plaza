import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import type { WeeklyRecurrence } from "@/lib/format";
import { localize } from "@/lib/localized";
import { cachedQuery } from "@/lib/public-cache";
import { sanitizeRichText } from "@/lib/sanitize";
import type { HappeningCard, HappeningDetail, MovieCard } from "./types";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

const SELECT = {
  id: true,
  slug: true,
  type: true,
  titleEn: true,
  titleTet: true,
  titlePt: true,
  titleId: true,
  summaryEn: true,
  summaryTet: true,
  summaryPt: true,
  summaryId: true,
  posterUrl: true,
  bannerUrl: true,
  locationText: true,
  minSpendUsd: true,
  isRecurring: true,
  recurrenceRule: true,
  recurrenceJson: true,
  startsAt: true,
  expiresAt: true,
  publishedAt: true,
  isFeatured: true,
  category: { select: { nameEn: true, nameTet: true, namePt: true, nameId: true } },
  tenant: { select: { slug: true, name: true } },
} satisfies Prisma.EventPromoSelect;

type Row = Prisma.EventPromoGetPayload<{ select: typeof SELECT }>;

function parseRecurrence(value: unknown): WeeklyRecurrence | null {
  const v = value as { days?: unknown; start?: unknown; end?: unknown } | null;
  if (!v || !Array.isArray(v.days) || typeof v.start !== "string") return null;
  return { days: v.days.filter((d): d is number => Number.isInteger(d)), start: v.start, end: typeof v.end === "string" ? v.end : null };
}

function toCard(row: Row, locale: string): HappeningCard {
  return {
    id: row.id,
    slug: row.slug,
    type: row.type,
    title: localize("title", row, locale) ?? row.titleEn,
    summary: localize("summary", row, locale),
    posterUrl: row.posterUrl,
    bannerUrl: row.bannerUrl,
    locationText: row.locationText,
    minSpendUsd: row.minSpendUsd ? Number(row.minSpendUsd.toString()) : null,
    isRecurring: row.isRecurring,
    recurrenceRule: row.recurrenceRule,
    recurrence: parseRecurrence(row.recurrenceJson),
    startsAt: iso(row.startsAt),
    expiresAt: iso(row.expiresAt),
    publishedAt: iso(row.publishedAt),
    isFeatured: row.isFeatured,
    category: row.category ? localize("name", row.category, locale) : null,
    tenant: row.tenant,
  };
}

/** PUBLISHED and not yet expired. Pages re-check the window per request (the cache may be a few minutes old). */
function visible(now: Date): Prisma.EventPromoWhereInput {
  return { status: "PUBLISHED", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
}

export const listHappenings = cachedQuery(
  "happenings",
  ["events", "buildings"],
  async (locale: string, type?: "EVENT" | "PROMO" | "NEWS"): Promise<HappeningCard[]> => {
    const rows = await getDb().eventPromo.findMany({
      where: { ...visible(new Date()), ...(type ? { type } : {}) },
      select: SELECT,
      orderBy: [{ isFeatured: "desc" }, { publishedAt: "desc" }, { startsAt: "asc" }],
      take: 100,
    });
    return rows.map((r) => toCard(r, locale));
  },
);

export const getHappening = cachedQuery(
  "happening",
  ["events"],
  async (slug: string, locale: string): Promise<HappeningDetail | null> => {
    const row = await getDb().eventPromo.findFirst({
      where: { slug, ...visible(new Date()) },
      select: { ...SELECT, contentEn: true, contentTet: true, contentPt: true, contentId: true },
    });
    if (!row) return null;
    const html = localize("content", row, locale);
    return { ...toCard(row, locale), contentHtml: html ? sanitizeRichText(html) : null };
  },
);

// ─── Cinema ──────────────────────────────────────────────────────────────────

export const listMovies = cachedQuery("movies", ["movies"], async (locale: string): Promise<MovieCard[]> => {
  void locale; // movie titles/synopses are not translated (they are film titles)
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rows = await getDb().movie.findMany({
    orderBy: [{ status: "asc" }, { title: "asc" }],
    include: {
      showtimes: { where: { isActive: true, startsAt: { gte: since } }, orderBy: { startsAt: "asc" }, take: 60 },
    },
    take: 60,
  });
  return rows.map((m) => ({
    id: m.id,
    slug: m.slug,
    title: m.title,
    synopsis: m.synopsis,
    posterUrl: m.posterUrl,
    trailerUrl: m.trailerUrl,
    genre: m.genre,
    durationMin: m.durationMin,
    rating: m.rating,
    status: m.status,
    releaseDate: iso(m.releaseDate),
    showtimes: m.showtimes.map((s) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      hallName: s.hallName,
      ticketPriceUsd: Number(s.ticketPriceUsd.toString()),
    })),
  }));
});

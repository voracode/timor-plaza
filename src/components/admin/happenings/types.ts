import type { getEvent } from "@/server/admin/events";
import type { getMovie } from "@/server/admin/cinema";

export type EventType = "EVENT" | "PROMO" | "NEWS";
export type PublishStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type MovieStatus = "NOW_SHOWING" | "COMING_SOON";

export const EVENT_TYPES: readonly EventType[] = ["EVENT", "PROMO", "NEWS"];
export const PUBLISH_STATUSES: readonly PublishStatus[] = ["DRAFT", "PUBLISHED", "ARCHIVED"];
export const MOVIE_STATUSES: readonly MovieStatus[] = ["NOW_SHOWING", "COMING_SOON"];

export const TYPE_LABELS: Record<EventType, string> = { EVENT: "Event", PROMO: "Promo", NEWS: "News" };

export interface CategoryOption {
  id: string;
  nameEn: string;
}

/** Plain, serialisable event record handed from the server page to the editor. */
export interface EventFormData {
  id: string;
  slug: string;
  type: EventType;
  status: PublishStatus;
  titleEn: string;
  titleTet: string;
  titlePt: string;
  titleId: string;
  summaryEn: string;
  summaryTet: string;
  summaryPt: string;
  summaryId: string;
  contentEn: string;
  contentTet: string;
  contentPt: string;
  contentId: string;
  posterUrl: string | null;
  bannerUrl: string | null;
  categoryId: string;
  tenant: { id: string; name: string } | null;
  locationText: string;
  /** USD, plain number string ("25.00") or "". */
  minSpendUsd: string;
  isFeatured: boolean;
  isRecurring: boolean;
  recurrenceRule: string | null;
  recurrenceJson: unknown;
  /** ISO instants */
  startsAt: string | null;
  expiresAt: string | null;
}

type EventRecord = Awaited<ReturnType<typeof getEvent>>;

export function toEventFormData(e: EventRecord): EventFormData {
  return {
    id: e.id,
    slug: e.slug,
    type: e.type,
    status: e.status,
    titleEn: e.titleEn,
    titleTet: e.titleTet ?? "",
    titlePt: e.titlePt ?? "",
    titleId: e.titleId ?? "",
    summaryEn: e.summaryEn ?? "",
    summaryTet: e.summaryTet ?? "",
    summaryPt: e.summaryPt ?? "",
    summaryId: e.summaryId ?? "",
    contentEn: e.contentEn ?? "",
    contentTet: e.contentTet ?? "",
    contentPt: e.contentPt ?? "",
    contentId: e.contentId ?? "",
    posterUrl: e.posterUrl,
    bannerUrl: e.bannerUrl,
    categoryId: e.categoryId ?? "",
    tenant: e.tenant ? { id: e.tenant.id, name: e.tenant.name } : null,
    locationText: e.locationText ?? "",
    minSpendUsd: e.minSpendUsd ? e.minSpendUsd.toString() : "",
    isFeatured: e.isFeatured,
    isRecurring: e.isRecurring,
    recurrenceRule: e.recurrenceRule,
    recurrenceJson: e.recurrenceJson,
    startsAt: e.startsAt ? e.startsAt.toISOString() : null,
    expiresAt: e.expiresAt ? e.expiresAt.toISOString() : null,
  };
}

/** Plain movie record for the cinema form. */
export interface MovieFormData {
  id: string;
  slug: string;
  title: string;
  synopsis: string;
  posterUrl: string | null;
  trailerUrl: string;
  genre: string;
  durationMin: string;
  rating: string;
  status: MovieStatus;
  /** ISO instant or null */
  releaseDate: string | null;
}

export interface ShowtimeRow {
  id: string;
  /** ISO instant */
  startsAt: string;
  hallName: string;
  /** USD, plain number string ("7.50") */
  ticketPriceUsd: string;
  isActive: boolean;
}

type MovieRecord = Awaited<ReturnType<typeof getMovie>>;

export function toMovieFormData(m: MovieRecord): MovieFormData {
  return {
    id: m.id,
    slug: m.slug,
    title: m.title,
    synopsis: m.synopsis ?? "",
    posterUrl: m.posterUrl,
    trailerUrl: m.trailerUrl ?? "",
    genre: m.genre ?? "",
    durationMin: m.durationMin === null ? "" : String(m.durationMin),
    rating: m.rating ?? "",
    status: m.status,
    releaseDate: m.releaseDate ? m.releaseDate.toISOString() : null,
  };
}

export function toShowtimeRows(m: MovieRecord): ShowtimeRow[] {
  return m.showtimes.map((s) => ({
    id: s.id,
    startsAt: s.startsAt.toISOString(),
    hallName: s.hallName,
    ticketPriceUsd: s.ticketPriceUsd.toString(),
    isActive: s.isActive,
  }));
}

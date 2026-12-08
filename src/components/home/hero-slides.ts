import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PHOTOS } from "@/config/photos";
import { DAY_KEYS, toIntlLocale, type OpeningHours, type TimeRange } from "@/lib/format";
import { timingOf } from "@/lib/happening-timing";
import { formatWhen } from "@/lib/when";
import type { HomeData, PublicSettings } from "@/server/public/types";
import type { HeroFact, HeroSlide } from "./hero-types";

const MARKET_SLUG = "saturday-night-market";

/** The single range if the mall keeps the same hours every day, else null (the live badge covers irregular hours). */
function uniformHours(hours: OpeningHours | null): TimeRange | null {
  if (!hours) return null;
  const days = DAY_KEYS.map((d) => hours[d]);
  if (days.some((d) => !d || d.length !== 1)) return null;
  const first = days[0]![0]!;
  return days.every((d) => d![0]!.open === first.open && d![0]!.close === first.close) ? first : null;
}

/** Localised weekday name, e.g. 6 → "Saturday" / "Sábado". */
function weekdayName(day: number, locale: string): string {
  // 2023-01-01 was a Sunday.
  return new Intl.DateTimeFormat(toIntlLocale(locale), { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2023, 0, 1 + day)));
}

/**
 * Hero slides: the mall, the hotel and the Saturday Night Market (always), followed by any
 * other events the admin picked in Settings → hero. Only facts we can verify are shown:
 * live counts, the mall's real hours (when set) and the event's real schedule.
 */
export async function buildHeroSlides({ locale, data, settings, now }: { locale: Locale; data: HomeData; settings: PublicSettings; now: Date }): Promise<HeroSlide[]> {
  const t = await getTranslations({ locale, namespace: "Home" });

  const hours = uniformHours(settings.openingHours.mall);
  const mallFacts: HeroFact[] = [
    ...(hours ? [{ icon: "clock" as const, text: t("hero.facts.openDaily", { from: hours.open, to: hours.close }) }] : []),
    ...(data.counts.stores > 0 ? [{ icon: "store" as const, text: t("hero.facts.stores", { count: data.counts.stores }) }] : []),
    ...(data.counts.dining > 0 ? [{ icon: "utensils" as const, text: t("hero.facts.dining", { count: data.counts.dining }) }] : []),
    { icon: "pin", text: t("hero.facts.location") },
  ];

  const market = data.heroEvents.find((e) => e.slug === MARKET_SLUG) ?? null;
  const marketTiming = market ? timingOf(market, now) : null;
  const rule = market?.recurrence;
  const weekly =
    rule && rule.days.length === 1
      ? t("hero.facts.weekly", { day: weekdayName(rule.days[0]!, locale), from: rule.start, to: rule.end ?? "" }).replace(/[–-]\s*$/, "")
      : (market?.recurrenceRule ?? null);
  const marketFacts: HeroFact[] = [
    ...(weekly ? [{ icon: "calendar" as const, text: weekly }] : []),
    { icon: "music", text: t("hero.facts.liveMusic") },
    { icon: "family", text: t("hero.facts.family") },
    { icon: "pin", text: t("hero.facts.courtyard") },
  ];

  const slides: HeroSlide[] = [
    {
      id: "mall",
      eyebrow: t("hero.mall.eyebrow"),
      eyebrowIcon: "store",
      title: t("hero.mall.title"),
      subtitle: t("hero.mall.subtitle"),
      body: t("hero.mall.body"),
      live: false,
      imageUrl: PHOTOS.mall.src,
      imagePosition: PHOTOS.mall.position,
      primary: { label: t("hero.mall.primary"), href: "/stores" },
      secondary: { label: t("hero.mall.secondary"), href: "/contact" },
      facts: mallFacts,
    },
    {
      id: "hotel",
      eyebrow: t("hero.hotel.eyebrow"),
      eyebrowIcon: "bed",
      title: t("hero.hotel.title"),
      subtitle: t("hero.hotel.subtitle"),
      body: t("hero.hotel.body"),
      live: false,
      imageUrl: PHOTOS.hotel.src,
      imagePosition: PHOTOS.hotel.position,
      primary: { label: t("hero.hotel.primary"), href: "/contact" },
      secondary: { label: t("hero.hotel.secondary"), href: "/stores?building=TIMOR_PLAZA_HOTEL" },
      facts: [
        { icon: "bed", text: t("hero.facts.hotelApartments") },
        { icon: "door", text: t("hero.facts.mallAccess") },
        { icon: "pin", text: t("hero.facts.locationCentral") },
      ],
    },
    {
      id: "market",
      eyebrow: t("hero.market.eyebrow"),
      eyebrowIcon: "music",
      title: t("hero.market.title"),
      subtitle: t("hero.market.subtitle"),
      body: t("hero.market.body"),
      live: marketTiming?.live ?? false,
      imageUrl: PHOTOS.market.src,
      imagePosition: PHOTOS.market.position,
      primary: { label: t("hero.market.primary"), href: "/stores?group=dining" },
      secondary: { label: t("hero.market.secondary"), href: market ? `/happenings/${market.slug}` : "/happenings" },
      facts: marketFacts,
    },
  ];

  // Any other events picked in Settings → hero follow the three brand slides.
  for (const e of data.heroEvents) {
    if (e.slug === MARKET_SLUG) continue;
    const timing = timingOf(e, now);
    slides.push({
      id: e.id,
      eyebrow: t("heroEyebrow"),
      eyebrowIcon: "calendar",
      title: e.title,
      subtitle: null,
      body: e.summary,
      live: timing.live,
      imageUrl: e.bannerUrl ?? e.posterUrl ?? PHOTOS.mall.src,
      imagePosition: e.bannerUrl || e.posterUrl ? "50% 50%" : PHOTOS.mall.position,
      primary: { label: t("hero.eventSchedule"), href: `/happenings/${e.slug}` },
      secondary: null,
      facts: timing.start && !timing.live ? [{ icon: "calendar", text: t("nextUp", { when: formatWhen(timing.start, locale) }) }] : [],
    });
  }

  return slides;
}

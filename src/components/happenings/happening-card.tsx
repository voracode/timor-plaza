import { ArrowRight, CalendarDays, Clock, MapPin, Newspaper, Percent, Radio, Repeat } from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PHOTOS } from "@/config/photos";
import { Link } from "@/i18n/navigation";
import { formatDiliDate, formatUsd } from "@/lib/format";
import { endsLabel, timingOf } from "@/lib/happening-timing";
import { cn } from "@/lib/utils";
import { formatWhen } from "@/lib/when";
import type { HappeningCard as Happening } from "@/server/public/types";

/** Solid, saturated type colours (white text stays >= 4.5:1 in both colour schemes). */
const TYPE = {
  EVENT: { icon: CalendarDays, pill: "bg-[#0f766e]" },
  PROMO: { icon: Percent, pill: "bg-[#be123c]" },
  NEWS: { icon: Newspaper, pill: "bg-[#0369a1]" },
} as const;

/** The logo's six squares, drawn in one colour (watermark on the artwork panels). */
function Squares({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 316 316" className={className} fill="currentColor" aria-hidden focusable="false">
      <rect x="0" y="0" width="100" height="100" />
      <rect x="108" y="0" width="100" height="100" />
      <rect x="216" y="0" width="100" height="100" />
      <rect x="108" y="108" width="100" height="100" />
      <rect x="216" y="108" width="100" height="100" />
      <rect x="108" y="216" width="100" height="100" />
    </svg>
  );
}

/**
 * The artwork of a happening. Uploaded posters win; otherwise each type gets its own designed
 * panel, so a page of cards without photos still has variety: events use the site photography,
 * promos a bold colour field with the spend threshold, news a deep navy panel.
 */
function Art({ item, big = false, sizes, priority = false }: { item: Happening; big?: boolean; sizes: string; priority?: boolean }) {
  const uploaded = item.posterUrl ?? item.bannerUrl;
  if (uploaded) {
    return (
      <>
        <Image src={uploaded} alt="" fill unoptimized priority={priority} sizes={sizes} className="object-cover transition-transform duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-deep/55 via-transparent to-transparent" aria-hidden />
      </>
    );
  }

  if (item.type === "PROMO") {
    const amount = item.minSpendUsd !== null ? formatUsd(item.minSpendUsd).replace(/\.00$/, "") : null;
    return (
      <div className="absolute inset-0 overflow-hidden bg-gradient-to-br from-[#d9263b] via-[#e4452b] to-[#f1812d]" aria-hidden>
        <Squares className="absolute -right-8 -bottom-8 size-48 text-white/15 transition-transform duration-700 group-hover:rotate-6 group-hover:scale-110" />
        <Squares className="absolute -top-10 -left-10 size-32 text-white/10" />
        <div className="absolute inset-0 flex items-center justify-center text-white">
          {amount ? (
            <span className={cn("font-display leading-none font-bold tracking-tight", big ? "text-8xl sm:text-9xl" : "text-6xl")}>{amount}</span>
          ) : (
            <Percent className={big ? "size-28" : "size-16"} strokeWidth={2.5} />
          )}
        </div>
      </div>
    );
  }

  if (item.type === "NEWS") {
    return (
      <div className="absolute inset-0 overflow-hidden bg-gradient-to-br from-slate-deep via-[#0b3b57] to-[#0369a1]" aria-hidden>
        <Squares className="absolute -right-6 -bottom-6 size-44 text-white/10 transition-transform duration-700 group-hover:scale-110" />
        <div className="absolute inset-0 flex items-center justify-center text-white/90">
          <Newspaper className={big ? "size-24" : "size-14"} strokeWidth={1.5} />
        </div>
      </div>
    );
  }

  const photo = item.slug === "saturday-night-market" ? PHOTOS.market : PHOTOS.mall;
  return (
    <>
      <Image
        src={photo.src}
        alt=""
        fill
        priority={priority}
        sizes={sizes}
        className="object-cover transition-transform duration-700 group-hover:scale-105"
        style={{ objectPosition: photo.position }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-deep/70 via-slate-deep/10 to-slate-deep/20" aria-hidden />
    </>
  );
}

/** Calendar tile: weekday, day and month of the next occurrence (Dili time). */
function DateTile({ start, locale, large = false, className }: { start: Date; locale: string; large?: boolean; className?: string }) {
  return (
    <div className={cn("rounded-2xl bg-white px-3 py-2 text-center text-slate-deep shadow-lg ring-1 ring-black/5", large ? "min-w-20 sm:px-4 sm:py-3" : "min-w-[4.25rem]", className)}>
      <p className="text-[11px] font-bold tracking-widest text-[#be123c] uppercase">{formatDiliDate(start, locale, { weekday: "short" })}</p>
      <p className={cn("font-display leading-none font-bold", large ? "text-3xl sm:text-4xl" : "text-3xl")}>{formatDiliDate(start, locale, { day: "numeric" })}</p>
      <p className="mt-0.5 text-[11px] font-semibold tracking-widest uppercase">{formatDiliDate(start, locale, { month: "short" })}</p>
    </div>
  );
}

function TypePill({ item, label, className }: { item: Happening; label: string; className?: string }) {
  const Icon = TYPE[item.type].icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-white shadow-md", TYPE[item.type].pill, className)}>
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

function LivePill({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald px-3 py-1.5 text-xs font-bold text-slate-deep shadow-md">
      <span className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-slate-deep/60 motion-reduce:animate-none" />
        <Radio className="relative size-2" aria-hidden />
      </span>
      {label}
    </span>
  );
}

async function context(item: Happening, now: Date) {
  const [t, locale] = await Promise.all([getTranslations("Happenings"), getLocale()]);
  const timing = timingOf(item, now);
  const ends = item.type === "PROMO" ? endsLabel(timing.daysLeft) : null;
  const endsText =
    ends && ends.kind !== "none" ? (ends.kind === "today" ? t("endsToday") : ends.kind === "tomorrow" ? t("endsTomorrow") : t("endsInDays", { days: ends.days })) : null;
  const when =
    timing.start && !timing.live && timing.upcoming
      ? item.isRecurring
        ? t("nextOccurrence", { when: formatWhen(timing.start, locale) })
        : t("startsOn", { date: formatWhen(timing.start, locale) })
      : null;
  const place = item.tenant ? t("atTenant", { tenant: item.tenant.name }) : item.locationText;
  return { t, locale, timing, endsText, when, place };
}

/** One row of "icon + fact" (schedule, next date, place). */
function Fact({ icon: Icon, children }: { icon: typeof Clock; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <span>{children}</span>
    </li>
  );
}

/** The lead story of the page: a wide split card, artwork on one side, the details and a button on the other. */
export async function HappeningFeature({ item, now = new Date() }: { item: Happening; now?: Date }) {
  const { t, locale, timing, endsText, when, place } = await context(item, now);
  const eyebrow = timing.live ? t("liveNow") : timing.upcoming ? t("upNext") : t(`types.${item.type}`);

  return (
    <article className="group relative grid overflow-hidden rounded-[2rem] border border-line bg-surface shadow-xl shadow-slate-deep/10 lg:grid-cols-[1.2fr_1fr]">
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-deep lg:aspect-auto lg:min-h-[26rem]">
        <Art item={item} big priority sizes="(min-width: 1024px) 55vw, 100vw" />
        <div className="absolute top-4 left-4 flex flex-wrap gap-2 sm:top-6 sm:left-6">
          <TypePill item={item} label={t(`types.${item.type}`)} />
          {timing.live ? <LivePill label={t("liveNow")} /> : null}
        </div>
        {timing.start ? <DateTile start={timing.start} locale={locale} large className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6" /> : null}
      </div>

      <div className="flex flex-col justify-center gap-5 p-6 sm:p-8 lg:p-12">
        <p className="flex items-center gap-2.5 text-xs font-bold tracking-[0.18em] text-teal-ink uppercase">
          <span className="flex gap-0.5" aria-hidden>
            <span className="size-2 bg-mark-red" />
            <span className="size-2 bg-mark-orange" />
            <span className="size-2 bg-mark-yellow" />
          </span>
          {eyebrow}
        </p>
        <h2 className="font-display text-3xl leading-[1.08] font-bold tracking-tight text-balance sm:text-4xl lg:text-5xl">
          <Link href={`/happenings/${item.slug}`} className="after:absolute after:inset-0 after:content-[''] hover:underline hover:decoration-2 hover:underline-offset-4">
            {item.title}
          </Link>
        </h2>
        {item.summary ? <p className="text-lg text-muted text-pretty">{item.summary}</p> : null}

        <ul className="flex flex-col gap-2 text-sm font-medium">
          {item.isRecurring && item.recurrenceRule ? <Fact icon={Repeat}>{item.recurrenceRule}</Fact> : null}
          {when ? <Fact icon={Clock}>{when}</Fact> : null}
          {place ? <Fact icon={MapPin}>{place}</Fact> : null}
        </ul>

        {item.minSpendUsd !== null || endsText ? (
          <div className="flex flex-wrap gap-2">
            {item.minSpendUsd !== null ? <Badge tone="amber">{t("minSpend", { amount: formatUsd(item.minSpendUsd) })}</Badge> : null}
            {endsText ? <Badge tone="crimson">{endsText}</Badge> : null}
          </div>
        ) : null}

        <span className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-1 w-fit transition-transform group-hover:translate-x-0.5")}>
          {t("viewDetails")}
          <ArrowRight className="size-4" aria-hidden />
        </span>
      </div>
    </article>
  );
}

/** Poster card for events and promos: artwork, a calendar tile straddling its edge, then the facts. */
export async function HappeningCard({ item, now = new Date() }: { item: Happening; now?: Date }) {
  const { t, locale, timing, endsText, when, place } = await context(item, now);

  return (
    <Link
      href={`/happenings/${item.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-deep">
        <Art item={item} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
        <div className="absolute top-3 right-3 left-3 flex items-start justify-between gap-2">
          <TypePill item={item} label={t(`types.${item.type}`)} />
          {timing.live ? <LivePill label={t("liveNow")} /> : null}
        </div>
      </div>

      <div className={cn("relative flex flex-1 flex-col gap-3 px-5 pb-5 sm:px-6 sm:pb-6", timing.start ? "pt-14" : "pt-5 sm:pt-6")}>
        {timing.start ? <DateTile start={timing.start} locale={locale} className="absolute -top-9 left-5 sm:left-6" /> : null}
        <h3 className="font-display text-2xl leading-tight font-bold text-balance group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{item.title}</h3>
        {item.summary ? <p className="line-clamp-3 text-sm text-muted">{item.summary}</p> : null}

        <div className="mt-auto flex flex-col gap-3 pt-2">
          <ul className="flex flex-col gap-1.5 text-sm font-medium">
            {item.isRecurring && item.recurrenceRule ? <Fact icon={Repeat}>{item.recurrenceRule}</Fact> : null}
            {when ? <Fact icon={Clock}>{when}</Fact> : null}
            {place ? <Fact icon={MapPin}>{place}</Fact> : null}
          </ul>
          {item.minSpendUsd !== null || endsText ? (
            <div className="flex flex-wrap gap-1.5">
              {item.minSpendUsd !== null ? <Badge tone="amber">{t("minSpend", { amount: formatUsd(item.minSpendUsd) })}</Badge> : null}
              {endsText ? <Badge tone="crimson">{endsText}</Badge> : null}
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

/** News as an editorial row: small artwork, headline, a line of summary, the publish date. */
export async function HappeningRow({ item }: { item: Happening }) {
  const [t, locale] = await Promise.all([getTranslations("Happenings"), getLocale()]);
  return (
    <Link
      href={`/happenings/${item.slug}`}
      className="group flex h-full items-center gap-4 rounded-3xl border border-line bg-surface p-3 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:gap-5 sm:p-4"
    >
      <div className="relative aspect-square w-24 shrink-0 overflow-hidden rounded-2xl bg-slate-deep sm:w-36 sm:aspect-[4/3]">
        <Art item={item} sizes="144px" />
      </div>
      <div className="min-w-0 flex-1 py-1">
        {item.publishedAt ? <p className="mb-1 text-xs font-bold tracking-wider text-[#0369a1] uppercase dark:text-sky-300">{formatDiliDate(item.publishedAt, locale, { dateStyle: "medium" })}</p> : null}
        <h3 className="font-display text-xl leading-snug font-bold text-balance group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{item.title}</h3>
        {item.summary ? <p className="mt-1 line-clamp-2 text-sm text-muted">{item.summary}</p> : null}
        <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold">
          {t("readMore")}
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" aria-hidden />
        </span>
      </div>
    </Link>
  );
}

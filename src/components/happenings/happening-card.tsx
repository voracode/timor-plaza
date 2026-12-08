import { CalendarDays, Newspaper, Percent, Radio } from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { MarkPattern } from "@/components/ui/layout";
import { Badge } from "@/components/ui/badge";
import { PHOTOS } from "@/config/photos";
import { Link } from "@/i18n/navigation";
import { formatUsd } from "@/lib/format";
import { endsLabel, timingOf } from "@/lib/happening-timing";
import { formatWhen } from "@/lib/when";
import type { HappeningCard as Happening } from "@/server/public/types";

const TYPE_ICON = { EVENT: CalendarDays, PROMO: Percent, NEWS: Newspaper } as const;
const TYPE_TONE = { EVENT: "teal", PROMO: "crimson", NEWS: "ocean" } as const;

export async function HappeningCard({ item, now = new Date(), compact = false }: { item: Happening; now?: Date; compact?: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("Happenings"), getLocale()]);
  const timing = timingOf(item, now);
  const ends = item.type === "PROMO" ? endsLabel(timing.daysLeft) : null;
  const Icon = TYPE_ICON[item.type];
  // No uploaded artwork yet: fall back to site photography, so cards still look like the brand.
  const uploaded = item.posterUrl ?? item.bannerUrl;
  const fallback = item.slug === "saturday-night-market" ? PHOTOS.market : PHOTOS.mall;
  const image = uploaded ?? fallback.src;

  return (
    <Link
      href={`/happenings/${item.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-line/50">
        <Image
          src={image}
          alt=""
          fill
          unoptimized={Boolean(uploaded)}
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="object-cover transition duration-300 group-hover:scale-[1.03]"
          style={uploaded ? undefined : { objectPosition: fallback.position }}
        />
        {uploaded ? null : (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-deep/55" aria-hidden>
            <MarkPattern className="size-16 opacity-95" />
          </div>
        )}
        <div className="absolute top-3 left-3 flex gap-1.5">
          <Badge tone={TYPE_TONE[item.type]} className="bg-surface/95 backdrop-blur">
            <Icon className="size-3.5" aria-hidden />
            {t(`types.${item.type}`)}
          </Badge>
          {timing.live ? (
            <Badge tone="emerald" className="bg-surface/95 backdrop-blur">
              <Radio className="size-3.5" aria-hidden />
              {t("liveNow")}
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="text-lg leading-snug font-semibold text-balance group-hover:underline">{item.title}</h3>
        {item.summary && !compact ? <p className="line-clamp-3 text-sm text-muted">{item.summary}</p> : null}

        <div className="mt-auto flex flex-col gap-1.5 pt-3 text-sm">
          {item.isRecurring && item.recurrenceRule ? <p className="font-medium">{item.recurrenceRule}</p> : null}
          {timing.start && !timing.live && timing.upcoming ? (
            <p className="text-muted">{item.isRecurring ? t("nextOccurrence", { when: formatWhen(timing.start, locale) }) : t("startsOn", { date: formatWhen(timing.start, locale) })}</p>
          ) : null}
          <div className="flex flex-wrap gap-1.5">
            {item.minSpendUsd !== null ? <Badge tone="amber">{t("minSpend", { amount: formatUsd(item.minSpendUsd) })}</Badge> : null}
            {ends && ends.kind !== "none" ? (
              <Badge tone="crimson">
                {ends.kind === "today" ? t("endsToday") : ends.kind === "tomorrow" ? t("endsTomorrow") : t("endsInDays", { days: ends.days })}
              </Badge>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
}

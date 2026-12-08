import { Radio } from "lucide-react";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { PHOTOS } from "@/config/photos";
import { Link } from "@/i18n/navigation";
import { formatDiliDate } from "@/lib/format";
import { timingOf } from "@/lib/happening-timing";
import type { HappeningCard } from "@/server/public/types";

/**
 * "Coming up" as a swipeable rail of tall poster cards: a big date block, the title in serif over
 * the photo, and the real schedule underneath. Snaps on touch, scrolls with the trackpad.
 */
export async function EventRail({ items, now }: { items: HappeningCard[]; now: Date }) {
  const [t, home, locale] = await Promise.all([getTranslations("Happenings"), getTranslations("Home"), getLocale()]);

  // Few items → wide landscape cards that fill the row; many → tall posters in four columns.
  const wide = items.length <= 2;
  const cols = items.length === 1 ? "lg:grid-cols-1" : items.length === 2 ? "lg:grid-cols-2" : items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";

  return (
    <ul className={`-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:gap-5 sm:px-6 lg:mx-0 lg:grid lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden ${cols}`}>
      {items.map((item) => {
        const timing = timingOf(item, now);
        const uploaded = item.posterUrl ?? item.bannerUrl;
        const fallback = item.slug === "saturday-night-market" ? PHOTOS.market : PHOTOS.mall;
        const day = timing.start ? formatDiliDate(timing.start, locale, { day: "numeric" }) : null;
        const month = timing.start ? formatDiliDate(timing.start, locale, { month: "short" }) : null;
        const weekday = timing.start ? formatDiliDate(timing.start, locale, { weekday: "short" }) : null;

        return (
          <li key={item.id} className="w-[78%] shrink-0 snap-start sm:w-[44%] lg:w-auto">
            <Link
              href={`/happenings/${item.slug}`}
              className={`group relative isolate flex flex-col justify-between overflow-hidden rounded-3xl p-5 text-white sm:p-6 ${wide ? "aspect-[4/5] lg:aspect-[16/10]" : "aspect-[4/5]"}`}
            >
              <Image
                src={uploaded ?? fallback.src}
                alt=""
                fill
                unoptimized={Boolean(uploaded)}
                sizes="(min-width: 1024px) 25vw, 80vw"
                className="-z-20 object-cover transition-transform duration-700 group-hover:scale-105"
                style={uploaded ? undefined : { objectPosition: fallback.position }}
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-deep via-slate-deep/50 to-slate-deep/10" aria-hidden />

              <div className="flex items-start justify-between gap-3">
                {day ? (
                  <div className="min-w-16 rounded-2xl bg-white px-3 py-2 text-center text-slate-deep shadow-lg">
                    <p className="text-[11px] font-bold tracking-widest text-crimson uppercase">{weekday}</p>
                    <p className="font-display text-3xl leading-none font-bold">{day}</p>
                    <p className="mt-0.5 text-[11px] font-semibold tracking-widest uppercase">{month}</p>
                  </div>
                ) : (
                  <span />
                )}
                {timing.live ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald px-3 py-1.5 text-xs font-bold text-slate-deep">
                    <Radio className="size-3.5" aria-hidden />
                    {home("liveNow")}
                  </span>
                ) : (
                  <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur">{t(`types.${item.type}`)}</span>
                )}
              </div>

              <div>
                <h3 className={`font-display leading-tight font-bold text-balance ${wide ? "text-2xl lg:text-4xl" : "text-2xl"}`}>{item.title}</h3>
                {item.isRecurring && item.recurrenceRule ? <p className="mt-2 text-sm font-medium text-amber">{item.recurrenceRule}</p> : null}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

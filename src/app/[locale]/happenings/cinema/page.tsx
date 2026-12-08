import { Clapperboard, Clock, Star } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { TrailerButton } from "@/components/cinema/trailer-button";
import { Badge } from "@/components/ui/badge";
import { Container, EmptyState, MarkPattern, PageHero, Section, SectionHeading } from "@/components/ui/layout";
import { TabsNav } from "@/components/ui/tabs-nav";
import { getPageLocale } from "@/i18n/page-locale";
import { formatDiliDate, formatDiliTime, formatUsd } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { groupShowtimes } from "@/lib/showtimes";
import { formatDay } from "@/lib/when";
import { youtubeId } from "@/lib/youtube";
import { listMovies } from "@/server/public/happenings";
import type { MovieCard } from "@/server/public/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "Cinema" });
  return pageMetadata({ locale, path: "/happenings/cinema", title: t("title"), description: t("intro") });
}

export default async function CinemaPage({ params }: Props) {
  const locale = await getPageLocale(params);
  const [t, h] = await Promise.all([getTranslations("Cinema"), getTranslations("Happenings")]);
  const movies = await listMovies(locale);
  const now = new Date();

  const nowShowing = movies.filter((m) => m.status === "NOW_SHOWING");
  const comingSoon = movies.filter((m) => m.status === "COMING_SOON");

  return (
    <>
      <PageHero photo="market" eyebrow="Timor Plaza" title={t("title")} description={t("intro")}>
        <TabsNav
          label={h("title")}
          tabs={[
            { href: "/happenings", label: h("tabs.all"), active: false },
            { href: "/happenings?type=EVENT", label: h("tabs.EVENT"), active: false },
            { href: "/happenings?type=PROMO", label: h("tabs.PROMO"), active: false },
            { href: "/happenings?type=NEWS", label: h("tabs.NEWS"), active: false },
            { href: "/happenings/cinema", label: h("tabs.cinema"), active: true },
          ]}
        />
      </PageHero>

      <Section>
        <Container>
          {movies.length === 0 ? (
            <EmptyState icon={<Clapperboard className="size-6" aria-hidden />} title={t("emptyTitle")} body={t("emptyBody")} />
          ) : (
            <div className="space-y-14">
              {nowShowing.length ? (
                <section aria-labelledby="now">
                  <SectionHeading as="h2" title={<span id="now">{t("nowShowing")}</span>} />
                  <MovieList movies={nowShowing} now={now} locale={locale} t={t} />
                </section>
              ) : null}
              {comingSoon.length ? (
                <section aria-labelledby="soon">
                  <SectionHeading as="h2" title={<span id="soon">{t("comingSoon")}</span>} />
                  <MovieList movies={comingSoon} now={now} locale={locale} t={t} />
                </section>
              ) : null}
              <p className="text-xs text-muted">{t("timesDili")}</p>
            </div>
          )}
        </Container>
      </Section>
    </>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<"Cinema">>>;

function MovieList({ movies, now, locale, t }: { movies: MovieCard[]; now: Date; locale: string; t: T }) {
  return (
    <ul className="grid gap-6 lg:grid-cols-2">
      {movies.map((movie) => {
        const days = groupShowtimes(movie.showtimes, now);
        const trailer = youtubeId(movie.trailerUrl);
        return (
          <li key={movie.id} className="flex gap-5 rounded-card border border-line bg-surface p-4 shadow-sm sm:p-5">
            <div className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-xl bg-line/50 sm:w-36">
              {movie.posterUrl ? (
                <Image src={movie.posterUrl} alt={movie.title} fill unoptimized sizes="144px" className="object-cover" />
              ) : (
                <div className="flex size-full items-center justify-center" aria-hidden>
                  <MarkPattern className="size-14" />
                </div>
              )}
            </div>

            <div className="flex min-w-0 flex-1 flex-col">
              <h3 className="text-xl leading-snug font-bold text-balance">{movie.title}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {movie.rating ? (
                  <Badge tone="crimson">
                    <Star className="size-3" aria-hidden />
                    {t("rating", { rating: movie.rating })}
                  </Badge>
                ) : null}
                {movie.genre ? <Badge tone="teal">{movie.genre}</Badge> : null}
                {movie.durationMin ? (
                  <Badge>
                    <Clock className="size-3" aria-hidden />
                    {t("minutes", { minutes: movie.durationMin })}
                  </Badge>
                ) : null}
              </div>
              {movie.synopsis ? <p className="mt-3 line-clamp-3 text-sm text-muted">{movie.synopsis}</p> : null}
              {movie.status === "COMING_SOON" && movie.releaseDate ? (
                <p className="mt-3 text-sm font-semibold">{t("releases", { date: formatDay(movie.releaseDate, locale) })}</p>
              ) : null}

              {days.length ? (
                <div className="mt-4 space-y-2.5">
                  <p className="text-xs font-semibold tracking-wide text-muted uppercase">{t("showtimes")}</p>
                  {days.slice(0, 4).map((day) => (
                    <div key={day.key} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span className="w-24 shrink-0 text-sm font-semibold">
                        {day.daysFromToday === 0
                          ? t("today")
                          : day.daysFromToday === 1
                            ? t("tomorrow")
                            : formatDiliDate(day.date, locale, { weekday: "short", day: "numeric", month: "short" })}
                      </span>
                      <ul className="flex flex-wrap gap-1.5">
                        {day.items.map((s) => (
                          <li
                            key={s.id}
                            title={`${s.hallName} · ${t("ticket", { price: formatUsd(s.ticketPriceUsd) })}`}
                            className="rounded-lg border border-line bg-background px-2.5 py-1 text-sm font-semibold tabular-nums"
                          >
                            {formatDiliTime(s.startsAt, locale)}
                            <span className="ml-1.5 text-xs font-normal text-muted">{formatUsd(s.ticketPriceUsd)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : movie.status === "NOW_SHOWING" ? (
                <p className="mt-4 text-sm text-muted">{t("noShowtimes")}</p>
              ) : null}

              {trailer ? (
                <div className="mt-auto pt-4">
                  <TrailerButton videoId={trailer} title={movie.title} label={t("trailer")} closeLabel={t("closeTrailer")} />
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

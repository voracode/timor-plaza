import { ArrowLeft, CalendarDays, MapPin, Radio, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { AnimatedLogo } from "@/components/home/animated-logo";
import { Container } from "@/components/ui/layout";
import { Link } from "@/i18n/navigation";
import { getPageLocale } from "@/i18n/page-locale";
import { formatUsd } from "@/lib/format";
import { endsLabel, timingOf } from "@/lib/happening-timing";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { formatDay, formatWhen } from "@/lib/when";
import { getHappening } from "@/server/public/happenings";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const { slug } = await params;
  const item = await getHappening(slug, locale);
  if (!item) return { title: "404" };
  return pageMetadata({
    locale,
    path: `/happenings/${slug}`,
    title: item.title,
    description: item.summary,
    image: item.bannerUrl ?? item.posterUrl,
    type: item.type === "NEWS" ? "article" : "website",
  });
}

export default async function HappeningPage({ params }: Props) {
  const locale = await getPageLocale(params);
  const { slug } = await params;
  const item = await getHappening(slug, locale);
  const now = new Date();
  // The cache can be minutes old: an item that has just expired must already 404.
  if (!item || (item.expiresAt && new Date(item.expiresAt) <= now)) notFound();

  const t = await getTranslations("Happenings");
  const timing = timingOf(item, now);
  const ends = item.type === "PROMO" ? endsLabel(timing.daysLeft) : null;
  const image = item.bannerUrl ?? item.posterUrl;

  const facts = [
    item.recurrenceRule ? { icon: CalendarDays, text: item.recurrenceRule } : null,
    timing.start && timing.upcoming
      ? { icon: CalendarDays, text: item.isRecurring ? t("nextOccurrence", { when: formatWhen(timing.start, locale) }) : t("startsOn", { date: formatWhen(timing.start, locale) }) }
      : null,
    item.expiresAt && item.type === "PROMO" ? { icon: CalendarDays, text: t("endsOn", { date: formatDay(item.expiresAt, locale) }) } : null,
    item.minSpendUsd !== null ? { icon: Wallet, text: t("minSpend", { amount: formatUsd(item.minSpendUsd) }) } : null,
    item.locationText ? { icon: MapPin, text: item.locationText } : null,
  ].filter((f): f is NonNullable<typeof f> => f !== null);

  const jsonLd =
    item.type === "EVENT"
      ? {
          "@context": "https://schema.org",
          "@type": "Event",
          name: item.title,
          description: item.summary ?? undefined,
          startDate: (timing.start ?? (item.startsAt ? new Date(item.startsAt) : undefined))?.toISOString(),
          endDate: (timing.end ?? undefined)?.toISOString(),
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          eventStatus: "https://schema.org/EventScheduled",
          image: image ? absoluteUrl(image) : undefined,
          url: absoluteUrl(`/${locale}/happenings/${slug}`),
          location: {
            "@type": "Place",
            name: item.locationText ?? "Timor Plaza",
            address: { "@type": "PostalAddress", streetAddress: "Rua Presidente Nicolau Lobato, Comoro", addressLocality: "Dili", addressCountry: "TL" },
          },
          organizer: { "@type": "Organization", name: "Timor Plaza" },
        }
      : null;

  return (
    <>
      {jsonLd ? <JsonLd data={jsonLd} /> : null}

      <div className="relative isolate overflow-hidden bg-slate-deep text-white">
        {image ? (
          <>
            <Image src={image} alt="" fill priority unoptimized sizes="100vw" className="-z-20 object-cover" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-slate-deep via-slate-deep/70 to-slate-deep/30" aria-hidden />
          </>
        ) : (
          <div className="pointer-events-none absolute top-1/2 right-8 z-10 hidden -translate-y-1/2 lg:block">
            <div className="pointer-events-auto">
              <AnimatedLogo compact />
            </div>
          </div>
        )}
        <Container className="py-14 sm:py-20">
          <Link href="/happenings" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white">
            <ArrowLeft className="size-4" aria-hidden />
            {t("back")}
          </Link>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Badge className="bg-white/15 text-white">{t(`types.${item.type}`)}</Badge>
            {timing.live ? (
              <Badge className="bg-emerald text-slate-deep">
                <Radio className="size-3.5" aria-hidden />
                {t("liveNow")}
              </Badge>
            ) : null}
            {ends && ends.kind !== "none" ? (
              <Badge className="bg-crimson text-white">
                {ends.kind === "today" ? t("endsToday") : ends.kind === "tomorrow" ? t("endsTomorrow") : t("endsInDays", { days: ends.days })}
              </Badge>
            ) : null}
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-tight font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">{item.title}</h1>
          {item.summary ? <p className="mt-4 max-w-2xl text-lg text-slate-300 text-pretty">{item.summary}</p> : null}
        </Container>
      </div>

      <Container className="py-12">
        <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
          <div>
            {item.contentHtml ? (
              <div className="rich-text max-w-2xl text-lg" dangerouslySetInnerHTML={{ __html: item.contentHtml }} />
            ) : null}
            {item.tenant ? (
              <p className="mt-8">
                <Link href={`/stores/${item.tenant.slug}`} className="font-semibold text-ocean-ink underline underline-offset-4">
                  {t("atTenant", { tenant: item.tenant.name })}
                </Link>
              </p>
            ) : null}
          </div>

          {facts.length ? (
            <aside className="h-fit rounded-card border border-line bg-surface p-5">
              <ul className="space-y-3 text-sm">
                {facts.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex gap-3">
                    <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                    <span className="font-medium">{text}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">{t("timesDili")}</p>
            </aside>
          ) : null}
        </div>
      </Container>
    </>
  );
}

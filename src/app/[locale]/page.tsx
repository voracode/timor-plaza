import { ArrowRight, ArrowUpRight, Building, Building2, LayoutPanelTop, Sparkles, Store, Warehouse } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { TenantCard } from "@/components/directory/tenant-card";
import { TenantLogo } from "@/components/directory/tenant-logo";
import { EventRail } from "@/components/home/event-rail";
import { buildHeroSlides } from "@/components/home/hero-slides";
import { HomeHero } from "@/components/home/home-hero";
import { QuickLinks } from "@/components/home/quick-links";
import { StatsBand } from "@/components/home/stats-band";
import { Ticker } from "@/components/home/ticker";
import { Worlds } from "@/components/home/worlds";
import { buttonVariants } from "@/components/ui/button";
import { Container, EmptyState, Section, SectionHeading } from "@/components/ui/layout";
import { CountUp } from "@/components/ui/count-up";
import { Marquee } from "@/components/ui/marquee";
import { PHOTOS } from "@/config/photos";
import { buildSocialLinks } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { getPageLocale } from "@/i18n/page-locale";
import { formatDiliDate } from "@/lib/format";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { scopeOfTenant } from "@/lib/tenant-scope";
import { cn } from "@/lib/utils";
import { ANCHOR_SLUGS } from "@/server/public/anchors";
import { getHomeData } from "@/server/public/home";
import { getPublicSettings } from "@/server/public/settings";
import { listTenantsBySlugs } from "@/server/public/tenants";

// Rendered per request (so `next build` needs no database); the data underneath is cached and tagged.
export const dynamic = "force-dynamic";

/** The four space types the leasing team offers; each tile uses one colour of the logo mark. */
const SPACE_TYPES = [
  { type: "OFFICE", icon: Building, tile: "bg-mark-blue text-white" },
  { type: "RETAIL", icon: Store, tile: "bg-mark-orange text-white" },
  { type: "ATRIUM_BOOTH", icon: LayoutPanelTop, tile: "bg-mark-green text-white" },
  { type: "WAREHOUSE", icon: Warehouse, tile: "bg-mark-yellow text-slate-deep" },
] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const [brand, t] = await Promise.all([getTranslations({ locale, namespace: "Brand" }), getTranslations({ locale, namespace: "Home" })]);
  return pageMetadata({
    locale,
    path: "/",
    // The homepage keeps the bare brand title (the layout's title template would repeat it).
    title: { absolute: `${brand("name")} — ${brand("tagline")}` },
    description: `${t("heroEyebrow")}. ${t("heroSubtitle")}`,
  });
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await getPageLocale(params);
  const [t, news, leasing, common, settings] = await Promise.all([
    getTranslations("Home"),
    getTranslations("News"),
    getTranslations("Leasing"),
    getTranslations("Common"),
    getPublicSettings(),
  ]);

  const heroSlugs = settings.hero.slides.flatMap((s) => (s.kind === "event" && s.slug ? [s.slug] : []));
  const [data, anchors] = await Promise.all([getHomeData(locale, heroSlugs), listTenantsBySlugs([...ANCHOR_SLUGS], locale)]);

  const now = new Date();

  // Hero: mall, hotel and the Saturday Night Market, then any other picked events.
  const slides = await buildHeroSlides({ locale, data, settings, now });
  const upcoming = data.upcoming.filter((e) => !e.expiresAt || new Date(e.expiresAt) > now);
  const socialLinks = buildSocialLinks(settings.social);

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "Timor Plaza — Dili Central",
            url: absoluteUrl(`/${locale}`),
            inLanguage: locale,
          },
          {
            "@context": "https://schema.org",
            "@type": "ShoppingCenter",
            name: "Timor Plaza — Dili Central",
            url: absoluteUrl(`/${locale}`),
            telephone: settings.contact.phone,
            address: { "@type": "PostalAddress", streetAddress: `${settings.address.street}, ${settings.address.district}`, addressLocality: settings.address.city, addressCountry: "TL" },
            sameAs: socialLinks.filter((l) => l.network !== "youtube").map((l) => l.href),
          },
        ]}
      />
      <HomeHero slides={slides} autoplayMs={settings.hero.autoplayMs} />
      <div className="brand-strip" aria-hidden />
      <Ticker />
      <QuickLinks mallHours={settings.openingHours.mall} />

      {/* one address for everything: asymmetric bento */}
      <Worlds counts={data.counts} />

      {/* live numbers */}
      <StatsBand counts={data.counts} />

      {/* coming up: poster rail */}
      <Section className="py-16 sm:py-24">
        <Container>
          <SectionHeading
            eyebrow={t("upcomingIntro")}
            title={t("upcomingTitle")}
            size="xl"
            className="reveal"
            action={
              <Link href="/happenings" className={buttonVariants({ variant: "outline", size: "md" })}>
                {common("viewAll")}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            }
          />
          {upcoming.length ? (
            <div className="reveal">
              <EventRail items={upcoming} now={now} />
            </div>
          ) : (
            <EmptyState icon={<Sparkles className="size-6" aria-hidden />} title={t("emptyEvents")} />
          )}
        </Container>
      </Section>

      {/* featured tenants on a tinted band */}
      {data.featuredTenants.length ? (
        <Section tone="alt" className="py-16 sm:py-24">
          <Container>
            <SectionHeading
              eyebrow={t("featuredIntro")}
              title={t("featuredTitle")}
              size="xl"
              className="reveal"
              action={
                <Link href="/stores" className={buttonVariants({ variant: "outline", size: "md" })}>
                  {common("viewAll")}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              }
            />
            <ul className="reveal grid grid-cols-2 gap-4 md:grid-cols-4">
              {data.featuredTenants.map((tenant, i) => (
                <li key={tenant.id}>
                  <TenantCard tenant={tenant} scope={scopeOfTenant(tenant.tenantType)} priority={i < 4} />
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      ) : null}

      {/* key anchors: endless logo strip */}
      {anchors.length ? (
        <section className="overflow-hidden py-14 sm:py-20" aria-labelledby="anchors-title">
          <Container>
            <div className="reveal mb-8 max-w-2xl">
              <h2 id="anchors-title" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                {t("anchorsTitle")}
              </h2>
              <p className="mt-2 text-muted">{t("anchorsIntro")}</p>
            </div>
          </Container>
          <Marquee duration={50}>
            {anchors.map((a) => (
              <Link
                key={a.id}
                href={scopeOfTenant(a.tenantType) === "corporate" ? `/corporate/${a.slug}` : `/stores/${a.slug}`}
                className="group mx-3 block w-44 shrink-0 sm:w-52"
                title={a.name}
              >
                <TenantLogo name={a.name} logoUrl={a.logoUrl} className="transition duration-300 group-hover:-translate-y-1 group-hover:shadow-lg" />
                <span className="mt-2 block truncate text-center text-xs font-semibold text-muted group-hover:text-foreground">{a.name}</span>
              </Link>
            ))}
          </Marquee>
        </section>
      ) : null}

      {/* Plaza News & Announcements: editorial list */}
      <Section tone="alt" className="py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <div className="reveal lg:sticky lg:top-28 lg:self-start">
              <SectionHeading title={news("title")} size="xl" className="mb-6" />
              <Link href="/happenings?type=NEWS" className={buttonVariants({ variant: "primary", size: "lg" })}>
                {common("viewAll")}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            {data.news.length ? (
              <ul className="divide-y divide-line border-y border-line">
                {data.news.map((n) => {
                  const published = n.publishedAt;
                  return (
                    <li key={n.id} className="reveal">
                      <Link href={`/happenings/${n.slug}`} className="group grid grid-cols-[4.5rem_1fr_auto] items-center gap-5 py-7 sm:grid-cols-[6rem_1fr_auto] sm:gap-8">
                        <div className="text-center">
                          {published ? (
                            <>
                              <p className="font-display text-5xl leading-none font-bold sm:text-6xl">{formatDiliDate(published, locale, { day: "numeric" })}</p>
                              <p className="mt-1 text-xs font-bold tracking-[0.16em] text-crimson-ink uppercase">{formatDiliDate(published, locale, { month: "short", year: "numeric" })}</p>
                            </>
                          ) : null}
                        </div>
                        <div>
                          <h3 className="font-display text-xl leading-snug font-bold text-balance transition-colors group-hover:text-crimson-ink sm:text-2xl">{n.title}</h3>
                          {n.summary ? <p className="mt-2 line-clamp-2 text-muted">{n.summary}</p> : null}
                        </div>
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line transition duration-300 group-hover:rotate-45 group-hover:border-foreground group-hover:bg-foreground group-hover:text-background">
                          <ArrowUpRight className="size-5" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="self-start rounded-card border border-dashed border-line bg-surface px-6 py-10 text-center text-muted">{news("empty")}</p>
            )}
          </div>
        </Container>
      </Section>

      {/* lease CTA: full-bleed photograph (the building's own "now leasing" signs are in shot) */}
      <section className="relative isolate -mb-16 overflow-hidden bg-slate-deep text-white">
        <Image src={PHOTOS.mall.src} alt="" fill sizes="100vw" quality={75} className="-z-20 object-cover" style={{ objectPosition: "50% 30%" }} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-deep via-slate-deep/85 to-slate-deep/25 max-lg:to-slate-deep/60" aria-hidden />
        <Container className="grid min-h-[30rem] items-center gap-12 py-20 sm:min-h-[36rem] lg:grid-cols-[1.3fr_1fr] lg:gap-16">
          <div className="reveal max-w-3xl">
            <h2 className="font-display text-5xl leading-[1.02] font-bold tracking-tight text-balance sm:text-6xl lg:text-7xl">{t("leaseTitle")}</h2>
            <p className="mt-6 max-w-xl text-lg text-slate-200">{t("leaseBody")}</p>
            <Link href="/corporate/leasing" className={cn(buttonVariants({ variant: "hero", size: "lg" }), "mt-9 h-14 px-9 text-base")}>
              <Building2 className="size-5" aria-hidden />
              {t("leaseCta")}
            </Link>
          </div>

          {/* glass panel: the kinds of space on offer (real categories) and how many are free right now */}
          <aside aria-label={leasing("title")} className="reveal w-full max-w-md justify-self-start rounded-3xl border border-white/20 bg-slate-deep/60 p-6 shadow-2xl backdrop-blur-xl sm:p-8 lg:justify-self-end">
            {data.counts.availableSpaces > 0 ? (
              <div className="mb-6 flex items-end gap-4 border-b border-white/15 pb-6">
                <p className="font-display text-7xl leading-none font-bold tabular-nums text-mark-yellow">
                  <CountUp value={data.counts.availableSpaces} />
                </p>
                <p className="pb-1.5 text-sm font-semibold tracking-[0.14em] text-slate-300 uppercase">{leasing("available")}</p>
              </div>
            ) : null}
            <ul className="space-y-1.5">
              {SPACE_TYPES.map(({ type, icon: Icon, tile }) => (
                <li key={type}>
                  <Link href={`/corporate/leasing?type=${type}`} className="group flex items-center gap-4 rounded-2xl px-3 py-3 transition-colors hover:bg-white/10">
                    <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl shadow-sm", tile)}>
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="flex-1 text-base font-semibold">{leasing(`types.${type}`)}</span>
                    <ArrowUpRight className="size-5 text-slate-300 transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </Container>
      </section>

      {/* Social links live in the footer only (a second "Follow us" block right above it was redundant). */}
    </>
  );
}

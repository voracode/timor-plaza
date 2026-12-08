import { ArrowRight, Briefcase, Building2, Sparkles, Utensils } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { FacebookIcon, InstagramIcon, YoutubeIcon } from "@/components/brand/social-icons";
import { TenantCard } from "@/components/directory/tenant-card";
import { TenantLogo } from "@/components/directory/tenant-logo";
import { HappeningCard } from "@/components/happenings/happening-card";
import { HomeHero, type HeroSlide } from "@/components/home/home-hero";
import { QuickLinks } from "@/components/home/quick-links";
import { buttonVariants } from "@/components/ui/button";
import { Container, EmptyState, MarkPattern, Section, SectionHeading } from "@/components/ui/layout";
import { buildSocialLinks } from "@/config/site";
import { Link } from "@/i18n/navigation";
import { getPageLocale } from "@/i18n/page-locale";
import { timingOf } from "@/lib/happening-timing";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { scopeOfTenant } from "@/lib/tenant-scope";
import { cn } from "@/lib/utils";
import { formatDay, formatWhen } from "@/lib/when";
import { ANCHOR_SLUGS } from "@/server/public/anchors";
import { getHomeData } from "@/server/public/home";
import { getPublicSettings } from "@/server/public/settings";
import { listTenantsBySlugs } from "@/server/public/tenants";

// Rendered per request (so `next build` needs no database); the data underneath is cached and tagged.
export const dynamic = "force-dynamic";

const SOCIAL_ICON = { facebook: FacebookIcon, instagram: InstagramIcon, youtube: YoutubeIcon } as const;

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
  const [t, news, common, social, settings] = await Promise.all([
    getTranslations("Home"),
    getTranslations("News"),
    getTranslations("Common"),
    getTranslations("Social"),
    getPublicSettings(),
  ]);

  const heroSlugs = settings.hero.slides.flatMap((s) => (s.kind === "event" && s.slug ? [s.slug] : []));
  const [data, anchors] = await Promise.all([getHomeData(locale, heroSlugs), listTenantsBySlugs([...ANCHOR_SLUGS], locale)]);

  const now = new Date();

  // Hero: the picked events, as live as they are *right now*; otherwise the brand message.
  const slides: HeroSlide[] = data.heroEvents.length
    ? data.heroEvents.map((e) => {
        const timing = timingOf(e, now);
        return {
          id: e.id,
          title: e.title,
          subtitle: e.summary,
          when: timing.start && !timing.live ? formatWhen(timing.start, locale) : null,
          live: timing.live,
          imageUrl: e.bannerUrl ?? e.posterUrl,
          href: `/happenings/${e.slug}`,
        };
      })
    : [{ id: "brand", title: t("heroTitle"), subtitle: t("heroSubtitle"), when: null, live: false, imageUrl: null, href: null }];

  const upcoming = data.upcoming.filter((e) => !e.expiresAt || new Date(e.expiresAt) > now);

  const pillars = [
    { key: "food", icon: Utensils, accent: "border-t-crimson", href: "/stores?group=dining", count: data.counts.dining },
    { key: "fun", icon: Sparkles, accent: "border-t-amber", href: "/happenings", count: data.counts.happenings + data.counts.nowShowing },
    { key: "business", icon: Briefcase, accent: "border-t-ocean", href: "/corporate", count: data.counts.corporate },
  ] as const;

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
      <HomeHero slides={slides} autoplayMs={settings.hero.autoplayMs} eyebrow={t("heroEyebrow")} />
      <QuickLinks mallHours={settings.openingHours.mall} />

      {/* three pillars with live counters */}
      <Section>
        <Container>
          <div className="grid gap-5 md:grid-cols-3">
            {pillars.map(({ key, icon: Icon, accent, href, count }) => (
              <Link
                key={key}
                href={href}
                className={cn(
                  "group flex flex-col rounded-card border border-line border-t-4 bg-surface p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg",
                  accent,
                )}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">{t(`pillars.${key}.kicker`)}</p>
                  <Icon className="size-6 text-muted" aria-hidden />
                </div>
                <h2 className="mt-3 text-2xl leading-snug font-bold tracking-tight text-balance">{t(`pillars.${key}.title`)}</h2>
                <p className="mt-2 flex-1 text-muted">{t(`pillars.${key}.body`)}</p>
                <p className="mt-5 text-sm font-semibold">{t(`pillars.${key}.stat`, { count })}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ocean-ink">
                  {t(`pillars.${key}.cta`)}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </p>
              </Link>
            ))}
          </div>
        </Container>
      </Section>

      {/* coming up */}
      <Section tone="alt">
        <Container>
          <SectionHeading
            eyebrow={t("upcomingIntro")}
            title={t("upcomingTitle")}
            action={
              <Link href="/happenings" className={buttonVariants({ variant: "outline", size: "sm" })}>
                {common("viewAll")}
              </Link>
            }
          />
          {upcoming.length ? (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {upcoming.map((item) => (
                <li key={item.id}>
                  <HappeningCard item={item} now={now} compact />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Sparkles className="size-6" aria-hidden />} title={t("emptyEvents")} />
          )}
        </Container>
      </Section>

      {/* featured tenants */}
      {data.featuredTenants.length ? (
        <Section>
          <Container>
            <SectionHeading
              eyebrow={t("featuredIntro")}
              title={t("featuredTitle")}
              action={
                <Link href="/stores" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  {common("viewAll")}
                </Link>
              }
            />
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {data.featuredTenants.map((tenant, i) => (
                <li key={tenant.id}>
                  <TenantCard tenant={tenant} scope={scopeOfTenant(tenant.tenantType)} priority={i < 4} />
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      ) : null}

      {/* key anchors */}
      {anchors.length ? (
        <Section tone="alt">
          <Container>
            <SectionHeading title={t("anchorsTitle")} description={t("anchorsIntro")} />
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {anchors.map((a) => (
                <li key={a.id}>
                  <Link
                    href={scopeOfTenant(a.tenantType) === "corporate" ? `/corporate/${a.slug}` : `/stores/${a.slug}`}
                    className="group block rounded-xl text-center"
                    title={a.name}
                  >
                    <TenantLogo name={a.name} logoUrl={a.logoUrl} className="transition group-hover:shadow-md" />
                    <span className="mt-2 block truncate text-xs font-medium text-muted group-hover:text-foreground">{a.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      ) : null}

      {/* Plaza News & Announcements */}
      <Section>
        <Container>
          <SectionHeading
            title={news("title")}
            action={
              <Link href="/happenings?type=NEWS" className={buttonVariants({ variant: "outline", size: "sm" })}>
                {common("viewAll")}
              </Link>
            }
          />
          {data.news.length ? (
            <ul className="grid gap-5 md:grid-cols-3">
              {data.news.map((n) => (
                <li key={n.id}>
                  <Link
                    href={`/happenings/${n.slug}`}
                    className="group flex h-full flex-col rounded-card border border-line bg-surface p-5 shadow-sm transition hover:shadow-lg"
                  >
                    {n.publishedAt ? <p className="text-xs font-semibold text-muted">{formatDay(n.publishedAt, locale)}</p> : null}
                    <h3 className="mt-2 text-lg font-semibold group-hover:underline">{n.title}</h3>
                    {n.summary ? <p className="mt-2 line-clamp-3 text-sm text-muted">{n.summary}</p> : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-card border border-dashed border-line bg-surface px-6 py-8 text-center text-muted">{news("empty")}</p>
          )}
        </Container>
      </Section>

      {/* lease CTA */}
      <Section className="pt-0">
        <Container>
          <div className="relative isolate overflow-hidden rounded-card bg-slate-deep p-8 text-white sm:p-12">
            <div className="pointer-events-none absolute top-1/2 -right-8 -z-10 hidden -translate-y-1/2 opacity-90 sm:block" aria-hidden>
              <MarkPattern className="size-64" />
            </div>
            <h2 className="max-w-xl text-2xl font-bold tracking-tight text-balance sm:text-3xl">{t("leaseTitle")}</h2>
            <p className="mt-3 max-w-xl text-slate-300">{t("leaseBody")}</p>
            <Link href="/corporate/leasing" className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-white px-8 font-semibold text-slate-deep hover:bg-slate-200">
              <Building2 className="size-5" aria-hidden />
              {t("leaseCta")}
            </Link>
          </div>
        </Container>
      </Section>

      {/* social spotlight */}
      <Section tone="alt">
        <Container>
          <SectionHeading title={t("socialTitle")} description={t("socialBody")} />
          <ul className="flex flex-wrap gap-3">
            {socialLinks.map((link) => {
              const Icon = SOCIAL_ICON[link.network];
              return (
                <li key={`${link.network}-${link.label}`}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 rounded-full border border-line bg-background px-5 py-3 text-sm font-semibold transition-colors hover:bg-line/60"
                  >
                    <Icon className="size-5" />
                    <span className="sr-only">{social(link.network)}: </span>
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </Container>
      </Section>
    </>
  );
}

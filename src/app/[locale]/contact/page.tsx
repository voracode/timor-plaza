import { ArrowUpRight, Clock, ExternalLink, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OpenBadge } from "@/components/directory/open-badge";
import { ContactForm } from "@/components/forms/contact-form";
import { MapEmbed } from "@/components/media/map-embed";
import { buttonVariants } from "@/components/ui/button";
import { Container, PageHero, Section, SectionHeading } from "@/components/ui/layout";
import { buildSocialLinks } from "@/config/site";
import { getPageLocale } from "@/i18n/page-locale";
import { DAY_KEYS, getDiliParts } from "@/lib/format";
import { JsonLd } from "@/components/seo/json-ld";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { getPublicSettings } from "@/server/public/settings";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "Contact" });
  return pageMetadata({ locale, path: "/contact", title: t("title"), description: t("intro") });
}

export default async function ContactPage({ params }: Props) {
  const locale = await getPageLocale(params);
  const [t, common, dir, brand] = await Promise.all([getTranslations("Contact"), getTranslations("Common"), getTranslations("Directory"), getTranslations("Brand")]);
  const settings = await getPublicSettings();
  const { address, contact } = settings;

  const place = `Timor Plaza, ${address.street}, ${address.district}, ${address.city}, ${address.country}`;
  const embedUrl = `https://www.google.com/maps?q=${encodeURIComponent(place)}&output=embed`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;
  const searchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
  const tel = `tel:${contact.phone.replace(/[^\d+]/g, "")}`;
  const wa = `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`;
  const hours = settings.openingHours.mall;
  const todayKey = DAY_KEYS[getDiliParts(new Date()).weekday]!;
  const socialLinks = buildSocialLinks(settings.social);
  const fullAddress = `${address.street}, ${address.district}, ${address.city}, ${address.country}`;

  const tiles = [
    { key: "wa", href: wa, external: true, icon: MessageCircle, label: t("whatsappConcierge"), value: contact.whatsapp, tone: "bg-emerald text-slate-deep", chip: "bg-slate-deep/15" },
    { key: "tel", href: tel, external: false, icon: Phone, label: common("phone"), value: contact.phone, tone: "bg-slate-deep text-white ring-1 ring-white/20", chip: "bg-white/15" },
    { key: "dir", href: directionsUrl, external: true, icon: Navigation, label: common("getDirections"), value: `${address.district}, ${address.city}`, tone: "bg-surface text-foreground ring-1 ring-line", chip: "bg-mark-blue text-white" },
  ] as const;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ShoppingCenter",
          name: "Timor Plaza — Dili Central",
          url: absoluteUrl(`/${locale}`),
          telephone: contact.phone,
          address: { "@type": "PostalAddress", streetAddress: `${address.street}, ${address.district}`, addressLocality: address.city, addressCountry: "TL" },
          sameAs: socialLinks.filter((l) => l.network !== "youtube").map((l) => l.href),
        }}
      />

      <PageHero photo="hotel" eyebrow="Timor Plaza" title={t("title")} description={t("intro")}>
        <p className="pb-10 text-base font-semibold text-white sm:pb-12">{t("fasterResponse")}</p>
      </PageHero>

      {/* three direct channels, floating over the banner's lower edge */}
      <Container className="relative z-10 -mt-12 sm:-mt-14">
        <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {tiles.map(({ key, href, external, icon: Icon, label, value, tone, chip }) => (
            <li key={key}>
              <a
                href={href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className={cn("group flex h-full items-center gap-4 rounded-2xl p-5 shadow-xl transition duration-200 hover:-translate-y-1 hover:shadow-2xl", tone)}
              >
                <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl sm:size-12", chip)}>
                  <Icon className="size-5 sm:size-6" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold tracking-[0.12em] uppercase opacity-75">{label}</span>
                  <span className="mt-0.5 block text-base font-bold tracking-tight whitespace-nowrap xl:text-lg">{value}</span>
                </span>
                <ArrowUpRight className="hidden size-5 shrink-0 opacity-60 transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 xl:block" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </Container>

      <Section className="py-14 sm:py-20">
        <Container>
          <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.35fr] lg:gap-10">
            <div className="space-y-6">
              <div className="rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
                <dl className="space-y-7">
                  <div className="flex gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mark-red text-white">
                      <MapPin className="size-5" aria-hidden />
                    </span>
                    <div>
                      <dt className="text-xs font-bold tracking-[0.14em] text-muted uppercase">{t("address")}</dt>
                      <dd className="mt-1.5 font-semibold text-pretty">
                        {fullAddress}
                        {address.landmark ? <span className="mt-0.5 block font-normal text-muted">{address.landmark}</span> : null}
                      </dd>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mark-green text-white">
                      <Mail className="size-5" aria-hidden />
                    </span>
                    <div>
                      <dt className="text-xs font-bold tracking-[0.14em] text-muted uppercase">{t("hr")}</dt>
                      <dd className="mt-1.5">
                        <a href={`mailto:${contact.hrEmail}`} className="font-semibold text-ocean-ink underline-offset-4 hover:underline">
                          {contact.hrEmail}
                        </a>
                      </dd>
                    </div>
                  </div>
                </dl>
              </div>

              <section id="hours" aria-labelledby="hours-title" className="scroll-mt-24 rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 id="hours-title" className="flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-muted uppercase">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-mark-yellow text-slate-deep">
                      <Clock className="size-5" aria-hidden />
                    </span>
                    {t("hours")}
                  </h2>
                  <OpenBadge hours={hours} withTime />
                </div>
                {hours ? (
                  <dl className="space-y-1 text-sm">
                    {WEEK.map((day) => {
                      const ranges = hours[day] ?? [];
                      const today = day === todayKey;
                      return (
                        <div key={day} className={cn("flex justify-between gap-4 rounded-xl px-4 py-2.5", today ? "bg-foreground font-semibold text-background" : "text-foreground")}>
                          <dt>{dir(`days.${day}`)}</dt>
                          <dd className={cn("tabular-nums", today ? "" : "text-muted")}>{ranges.length ? ranges.map((r) => `${r.open}–${r.close}`).join(", ") : dir("dayClosed")}</dd>
                        </div>
                      );
                    })}
                  </dl>
                ) : (
                  <p className="text-sm text-muted">{t("hoursUnknown")}</p>
                )}
              </section>
            </div>

            <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
              <div className="brand-strip" aria-hidden />
              <div className="p-6 sm:p-10">
                <h2 className="mb-7 font-display text-3xl font-bold tracking-tight sm:text-4xl">{t("formTitle")}</h2>
                <ContactForm />
              </div>
            </div>
          </div>
        </Container>
      </Section>

      <Section tone="alt" className="-mb-16 py-14 sm:py-20">
        <Container>
          <SectionHeading
            as="h2"
            title={t("mapTitle")}
            size="xl"
            action={
              <div className="flex flex-wrap gap-2">
                <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "md" })}>
                  <Navigation className="size-4" aria-hidden />
                  {common("getDirections")}
                </a>
                <a href={searchUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "md" })}>
                  <ExternalLink className="size-4" aria-hidden />
                  {t("openMaps")}
                </a>
              </div>
            }
          />
          <MapEmbed embedUrl={embedUrl} title={t("mapTitle")} loadLabel={t("loadMap")} privacyNote={t("mapPrivacy")} address={fullAddress} heading={`${brand("name")} — ${brand("tagline")}`} />
        </Container>
      </Section>

      {/* Social links live in the footer only. */}
    </>
  );
}

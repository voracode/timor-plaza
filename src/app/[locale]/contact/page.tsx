import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FacebookIcon, InstagramIcon, YoutubeIcon } from "@/components/brand/social-icons";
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

const SOCIAL_ICON = { facebook: FacebookIcon, instagram: InstagramIcon, youtube: YoutubeIcon } as const;
const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "Contact" });
  return pageMetadata({ locale, path: "/contact", title: t("title"), description: t("intro") });
}

export default async function ContactPage({ params }: Props) {
  const locale = await getPageLocale(params);
  const [t, common, dir, social] = await Promise.all([
    getTranslations("Contact"),
    getTranslations("Common"),
    getTranslations("Directory"),
    getTranslations("Social"),
  ]);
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

      <PageHero photo="hotel" eyebrow="Timor Plaza" title={t("title")} description={t("intro")} />

      <Section>
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
            <div className="space-y-5">
              <div className="rounded-card border border-emerald/40 bg-emerald/10 p-5">
                <p className="font-semibold">{t("fasterResponse")}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp" })}>
                    <MessageCircle className="size-5" aria-hidden />
                    {t("whatsappConcierge")}
                  </a>
                  <a href={tel} className={buttonVariants({ variant: "outline" })}>
                    <Phone className="size-4" aria-hidden />
                    {contact.phone}
                  </a>
                </div>
                <p className="mt-3 text-sm text-muted">{contact.whatsapp}</p>
              </div>

              <dl className="space-y-5 rounded-card border border-line bg-surface p-5 text-sm">
                <div className="flex gap-3">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                  <div>
                    <dt className="font-semibold">{t("address")}</dt>
                    <dd className="mt-0.5 text-muted">
                      {address.street}, {address.district}, {address.city}, {address.country}
                      {address.landmark ? <span className="block">{address.landmark}</span> : null}
                    </dd>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Mail className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                  <div>
                    <dt className="font-semibold">{t("hr")}</dt>
                    <dd className="mt-0.5">
                      <a href={`mailto:${contact.hrEmail}`} className="font-medium text-ocean-ink hover:underline">
                        {contact.hrEmail}
                      </a>
                    </dd>
                  </div>
                </div>
              </dl>

              <section id="hours" aria-labelledby="hours-title" className="scroll-mt-24 rounded-card border border-line bg-surface p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 id="hours-title" className="flex items-center gap-2 text-sm font-semibold">
                    <Clock className="size-4 text-muted" aria-hidden />
                    {t("hours")}
                  </h2>
                  <OpenBadge hours={hours} withTime />
                </div>
                {hours ? (
                  <dl className="space-y-1 text-sm">
                    {WEEK.map((day) => {
                      const ranges = hours[day] ?? [];
                      return (
                        <div key={day} className={cn("flex justify-between gap-4 rounded-lg px-2 py-1", day === todayKey && "bg-line/60 font-semibold")}>
                          <dt>{dir(`days.${day}`)}</dt>
                          <dd className="text-muted tabular-nums">{ranges.length ? ranges.map((r) => `${r.open}–${r.close}`).join(", ") : dir("dayClosed")}</dd>
                        </div>
                      );
                    })}
                  </dl>
                ) : (
                  <p className="text-sm text-muted">{t("hoursUnknown")}</p>
                )}
              </section>
            </div>

            <div className="rounded-card border border-line bg-surface p-6 sm:p-8">
              <h2 className="mb-6 text-2xl font-bold tracking-tight">{t("formTitle")}</h2>
              <ContactForm />
            </div>
          </div>
        </Container>
      </Section>

      <Section tone="alt">
        <Container>
          <SectionHeading
            as="h2"
            title={t("mapTitle")}
            action={
              <div className="flex flex-wrap gap-2">
                <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm" })}>
                  <Navigation className="size-4" aria-hidden />
                  {common("getDirections")}
                </a>
                <a href={searchUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <ExternalLink className="size-4" aria-hidden />
                  {t("openMaps")}
                </a>
              </div>
            }
          />
          <MapEmbed embedUrl={embedUrl} title={t("mapTitle")} loadLabel={t("loadMap")} privacyNote={t("mapPrivacy")} />
        </Container>
      </Section>

      <Section>
        <Container>
          <SectionHeading as="h2" title={t("socialTitle")} description={t("socialBody")} />
          <ul className="flex flex-wrap gap-3">
            {socialLinks.map((link) => {
              const Icon = SOCIAL_ICON[link.network];
              return (
                <li key={`${link.network}-${link.label}`}>
                  <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2.5 rounded-full border border-line bg-surface px-5 py-3 text-sm font-semibold hover:bg-line/60">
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

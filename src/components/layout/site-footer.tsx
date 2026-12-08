import { MapPin, MessageCircle, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LogoMark } from "@/components/brand/logo-mark";
import { FacebookIcon, InstagramIcon, YoutubeIcon } from "@/components/brand/social-icons";
import { NewsletterForm } from "@/components/forms/newsletter-form";
import { Container } from "@/components/ui/layout";
import { buildSocialLinks, mapsDirectionsUrl, whatsappLink } from "@/config/site";
import { primaryNav } from "@/config/navigation";
import { Link } from "@/i18n/navigation";
import { getPublicSettings } from "@/server/public/settings";

const SOCIAL_ICON = { facebook: FacebookIcon, instagram: InstagramIcon, youtube: YoutubeIcon } as const;

export async function SiteFooter() {
  const [brand, nav, t, common, contact, social] = await Promise.all([
    getTranslations("Brand"),
    getTranslations("Nav"),
    getTranslations("Footer"),
    getTranslations("Common"),
    getTranslations("Contact"),
    getTranslations("Social"),
  ]);
  const settings = await getPublicSettings();
  const { address } = settings;
  const links = buildSocialLinks(settings.social);
  const tel = `tel:${settings.contact.phone.replace(/[^\d+]/g, "")}`;

  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <Container className="py-12">
        <div className="mb-12 grid gap-6 rounded-card border border-line bg-background p-6 sm:p-8 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-xl font-bold tracking-tight">{t("newsletterTitle")}</h2>
            <p className="mt-1 text-muted">{t("newsletterBody")}</p>
          </div>
          <NewsletterForm />
        </div>

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="inline-flex items-center gap-3" aria-label={brand("logoAlt")}>
              <LogoMark className="size-10" />
              <span className="leading-none">
                <span className="block text-sm font-extrabold tracking-[0.12em] uppercase">{brand("name")}</span>
                <span className="mt-1 block text-[11px] font-medium tracking-[0.18em] text-muted uppercase">{brand("tagline")}</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm text-muted">{t("operatedBy", { operator: address.operator, group: address.group })}</p>
          </div>

          <nav aria-label={t("explore")}>
            <h2 className="mb-3 text-sm font-semibold tracking-wide uppercase">{t("explore")}</h2>
            <ul className="space-y-2 text-sm">
              {primaryNav
                .filter((item) => item.key !== "home")
                .map((item) => (
                  <li key={item.key}>
                    <Link href={item.href} className="text-muted hover:text-foreground">
                      {nav(item.key)}
                    </Link>
                  </li>
                ))}
            </ul>
          </nav>

          <div>
            <h2 className="mb-3 text-sm font-semibold tracking-wide uppercase">{t("visit")}</h2>
            <address className="space-y-3 text-sm text-muted not-italic">
              <p className="flex gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  {address.street}, {address.district}, {address.city}, {address.country}
                  {address.landmark ? <span className="block">{address.landmark}</span> : null}
                </span>
              </p>
              <p>
                <a href={tel} className="flex items-center gap-2 hover:text-foreground">
                  <Phone className="size-4 shrink-0" aria-hidden />
                  <span className="sr-only">{common("phone")}: </span>
                  {settings.contact.phone}
                </a>
              </p>
              <p>
                <a href={whatsappLink()} className="flex items-center gap-2 hover:text-foreground">
                  <MessageCircle className="size-4 shrink-0" aria-hidden />
                  <span className="sr-only">{contact("whatsappConcierge")}: </span>
                  {settings.contact.whatsapp}
                </a>
              </p>
              <p>
                <a href={mapsDirectionsUrl()} target="_blank" rel="noopener noreferrer" className="font-medium text-ocean-ink underline underline-offset-4">
                  {common("getDirections")}
                </a>
              </p>
            </address>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold tracking-wide uppercase">{t("follow")}</h2>
            <ul className="space-y-2 text-sm">
              {links.map((link) => {
                const Icon = SOCIAL_ICON[link.network];
                return (
                  <li key={`${link.network}-${link.label}`}>
                    <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-muted hover:text-foreground">
                      <Icon className="size-5" />
                      <span className="sr-only">{social(link.network)}: </span>
                      {link.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <p className="mt-12 border-t border-line pt-6 text-sm text-muted">
          © {new Date().getFullYear()} {brand("name")} — {brand("tagline")}. {t("rights")}
        </p>
      </Container>
    </footer>
  );
}

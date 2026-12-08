import { MapPin, MessageCircle, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LogoMark } from "@/components/brand/logo-mark";
import { FacebookIcon, InstagramIcon, YoutubeIcon } from "@/components/brand/social-icons";
import { NewsletterForm } from "@/components/forms/newsletter-form";
import { Container, MarkPattern } from "@/components/ui/layout";
import { buildSocialLinks, mapsDirectionsUrl, whatsappLink } from "@/config/site";
import { primaryNav } from "@/config/navigation";
import { Link } from "@/i18n/navigation";
import { getPublicSettings } from "@/server/public/settings";

const SOCIAL_ICON = { facebook: FacebookIcon, instagram: InstagramIcon, youtube: YoutubeIcon } as const;

const LINK = "text-slate-300 transition-colors hover:text-white";

/** Always-dark footer (same navy as the hero and page banners), so it matches in light and dark mode. */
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
    <footer className="relative isolate mt-16 overflow-hidden bg-slate-deep text-white">
      <div className="pointer-events-none absolute -right-10 -bottom-10 -z-10 hidden opacity-[0.12] lg:block" aria-hidden>
        <MarkPattern className="size-96" />
      </div>
      <Container className="py-14">
        <div className="mb-14 grid gap-6 rounded-card border border-white/15 bg-white/5 p-6 backdrop-blur sm:p-8 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">{t("newsletterTitle")}</h2>
            <p className="mt-1 text-slate-300">{t("newsletterBody")}</p>
          </div>
          <NewsletterForm tone="dark" />
        </div>

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link href="/" className="inline-flex items-center gap-3" aria-label={brand("logoAlt")}>
              <LogoMark className="size-10" />
              <span className="leading-none">
                <span className="block text-sm font-extrabold tracking-[0.12em] uppercase">{brand("name")}</span>
                <span className="mt-1 block text-[11px] font-medium tracking-[0.18em] text-slate-300 uppercase">{brand("tagline")}</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm text-slate-300">{t("operatedBy", { operator: address.operator, group: address.group })}</p>
          </div>

          <nav aria-label={t("explore")}>
            <h2 className="mb-3 text-sm font-semibold tracking-wide text-white uppercase">{t("explore")}</h2>
            <ul className="space-y-2 text-sm">
              {primaryNav
                .filter((item) => item.key !== "home")
                .map((item) => (
                  <li key={item.key}>
                    <Link href={item.href} className={LINK}>
                      {nav(item.key)}
                    </Link>
                  </li>
                ))}
            </ul>
          </nav>

          <div>
            <h2 className="mb-3 text-sm font-semibold tracking-wide text-white uppercase">{t("visit")}</h2>
            <address className="space-y-3 text-sm text-slate-300 not-italic">
              <p className="flex gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden />
                <span>
                  {address.street}, {address.district}, {address.city}, {address.country}
                  {address.landmark ? <span className="block">{address.landmark}</span> : null}
                </span>
              </p>
              <p>
                <a href={tel} className={`flex items-center gap-2 ${LINK}`}>
                  <Phone className="size-4 shrink-0 text-amber" aria-hidden />
                  <span className="sr-only">{common("phone")}: </span>
                  {settings.contact.phone}
                </a>
              </p>
              <p>
                <a href={whatsappLink()} className={`flex items-center gap-2 ${LINK}`}>
                  <MessageCircle className="size-4 shrink-0 text-amber" aria-hidden />
                  <span className="sr-only">{contact("whatsappConcierge")}: </span>
                  {settings.contact.whatsapp}
                </a>
              </p>
              <p>
                <a href={mapsDirectionsUrl()} target="_blank" rel="noopener noreferrer" className="font-medium text-sky-300 underline underline-offset-4 hover:text-white">
                  {common("getDirections")}
                </a>
              </p>
            </address>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold tracking-wide text-white uppercase">{t("follow")}</h2>
            <ul className="space-y-2 text-sm">
              {links.map((link) => {
                const Icon = SOCIAL_ICON[link.network];
                return (
                  <li key={`${link.network}-${link.label}`}>
                    <a href={link.href} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2 ${LINK}`}>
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

        <p className="mt-12 border-t border-white/15 pt-6 text-sm text-slate-400">
          © {new Date().getFullYear()} {brand("name")} — {brand("tagline")}. {t("rights")}
        </p>
      </Container>
    </footer>
  );
}

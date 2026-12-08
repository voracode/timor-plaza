import { ArrowUpRight, BadgePercent, Clock, Newspaper, Store, UserSearch, Utensils, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { OpenBadge } from "@/components/directory/open-badge";
import { Container } from "@/components/ui/layout";
import { Link } from "@/i18n/navigation";
import type { OpeningHours } from "@/lib/format";

type LinkKey = "specialOffers" | "storeDirectory" | "openingTimes" | "plazaNews" | "eatingOut" | "findContact";

/** One colour per tile, taken from the six squares of the Timor Plaza mark. `icon` keeps the glyph legible on that colour. */
const LINKS: { key: LinkKey; href: string; icon: LucideIcon; tile: string }[] = [
  { key: "specialOffers", href: "/happenings?type=PROMO", icon: BadgePercent, tile: "bg-mark-red text-white" },
  { key: "storeDirectory", href: "/stores", icon: Store, tile: "bg-mark-orange text-white" },
  { key: "openingTimes", href: "/contact#hours", icon: Clock, tile: "bg-mark-yellow text-slate-deep" },
  { key: "plazaNews", href: "/happenings?type=NEWS", icon: Newspaper, tile: "bg-mark-green text-white" },
  { key: "eatingOut", href: "/stores?group=dining", icon: Utensils, tile: "bg-mark-lime text-slate-deep" },
  { key: "findContact", href: "/contact", icon: UserSearch, tile: "bg-mark-blue text-white" },
];

/**
 * The six shortcuts under the hero, as a 3×2 grid of cards. "Opening Times" shows the
 * mall's live open/closed status once its hours are set (and a plain hint until then).
 */
export async function QuickLinks({ mallHours }: { mallHours: OpeningHours | null }) {
  const t = await getTranslations("QuickLinks");

  return (
    <nav aria-label={t("label")} className="border-b border-line bg-gradient-to-b from-ocean/[0.07] via-background to-background">
      <Container className="py-8 sm:py-10">
        <ul className="grid gap-3 min-[520px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {LINKS.map(({ key, href, icon: Icon, tile }) => (
            <li key={key}>
              <Link
                href={href}
                className="group flex h-full items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-lg sm:p-5"
              >
                <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl shadow-sm sm:size-14 ${tile}`}>
                  <Icon className="size-6 sm:size-7" aria-hidden />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-base font-bold tracking-tight sm:text-lg">{t(key)}</span>
                  {key === "openingTimes" && mallHours ? (
                    <span className="flex min-h-6 items-center [&_span]:whitespace-nowrap">
                      <OpenBadge hours={mallHours} withTime />
                    </span>
                  ) : (
                    <span className="text-sm text-muted">{t(`hint.${key}`)}</span>
                  )}
                </span>
                <ArrowUpRight className="size-5 shrink-0 text-muted opacity-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </nav>
  );
}

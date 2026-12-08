import { BadgePercent, Clock, Newspaper, Store, UserSearch, Utensils } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { OpenBadge } from "@/components/directory/open-badge";
import { Container } from "@/components/ui/layout";
import { Link } from "@/i18n/navigation";
import type { OpeningHours } from "@/lib/format";

/** The six shortcuts under the hero. "Opening Times" shows the mall's live status once its hours are set. */
export async function QuickLinks({ mallHours }: { mallHours: OpeningHours | null }) {
  const t = await getTranslations("QuickLinks");

  const links = [
    { key: "specialOffers", href: "/happenings?type=PROMO", icon: BadgePercent, tone: "text-crimson-ink bg-crimson/10" },
    { key: "storeDirectory", href: "/stores", icon: Store, tone: "text-ocean-ink bg-ocean/10" },
    { key: "openingTimes", href: "/contact#hours", icon: Clock, tone: "text-amber-ink bg-amber/15" },
    { key: "plazaNews", href: "/happenings?type=NEWS", icon: Newspaper, tone: "text-teal-ink bg-teal/10" },
    { key: "eatingOut", href: "/stores?group=dining", icon: Utensils, tone: "text-emerald-ink bg-emerald/10" },
    { key: "findContact", href: "/contact", icon: UserSearch, tone: "text-ocean-ink bg-ocean/10" },
  ] as const;

  return (
    <nav aria-label={t("label")} className="border-b border-line bg-surface">
      <Container>
        <ul className="-mx-1 flex gap-2 overflow-x-auto py-4 sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-6">
          {links.map(({ key, href, icon: Icon, tone }) => (
            <li key={key} className="shrink-0 sm:shrink">
              <Link
                href={href}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-line/60"
              >
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="flex flex-col items-start gap-1">
                  <span className="text-sm font-semibold whitespace-nowrap">{t(key)}</span>
                  {key === "openingTimes" ? <OpenBadge hours={mallHours} withTime /> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </nav>
  );
}

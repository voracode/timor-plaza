import { ArrowUpRight, CalendarClock, Clock, Languages, MapPin } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/when";
import type { VacancyCard as Vacancy } from "@/server/public/types";

/**
 * One vacancy as a full-width row inside its department card: title first, then a single line of
 * facts. The department is not repeated (the card header already says it).
 */
export async function VacancyRow({ vacancy }: { vacancy: Vacancy }) {
  const [t, locale] = await Promise.all([getTranslations("Careers"), getLocale()]);

  return (
    <Link href={`/careers/${vacancy.slug}`} className="group flex items-center gap-4 px-5 py-5 transition-colors hover:bg-line/40 sm:px-7">
      <div className="min-w-0 flex-1">
        <h4 className="text-lg leading-snug font-bold tracking-tight text-balance sm:text-xl">{vacancy.title}</h4>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden />
            {t(`locations.${vacancy.location}`)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden />
            {t(`types.${vacancy.employmentType}`)}
          </span>
          {vacancy.mandarinRequired ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-ink">
              <Languages className="size-4" aria-hidden />
              {t("mandarin")}
            </span>
          ) : null}
          {vacancy.deadlineAt ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-crimson-ink">
              <CalendarClock className="size-4" aria-hidden />
              {t("deadline", { date: formatDay(vacancy.deadlineAt, locale) })}
            </span>
          ) : null}
        </p>
      </div>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line transition duration-300 group-hover:rotate-45 group-hover:border-foreground group-hover:bg-foreground group-hover:text-background">
        <ArrowUpRight className="size-5" aria-hidden />
      </span>
    </Link>
  );
}

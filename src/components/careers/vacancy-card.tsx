import { ArrowRight, Languages, MapPin } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { formatDay } from "@/lib/when";
import type { VacancyCard as Vacancy } from "@/server/public/types";

export async function VacancyCard({ vacancy }: { vacancy: Vacancy }) {
  const [t, locale] = await Promise.all([getTranslations("Careers"), getLocale()]);

  return (
    <Link
      href={`/careers/${vacancy.slug}`}
      className="group flex items-center justify-between gap-4 rounded-card border border-line bg-surface p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="min-w-0">
        <h3 className="text-lg leading-snug font-semibold group-hover:underline">{vacancy.title}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone="teal">{vacancy.departmentName}</Badge>
          <Badge>
            <MapPin className="size-3" aria-hidden />
            {t(`locations.${vacancy.location}`)}
          </Badge>
          <Badge>{t(`types.${vacancy.employmentType}`)}</Badge>
          {vacancy.mandarinRequired ? (
            <Badge tone="amber">
              <Languages className="size-3" aria-hidden />
              {t("mandarin")}
            </Badge>
          ) : null}
          {vacancy.deadlineAt ? <Badge tone="crimson">{t("deadline", { date: formatDay(vacancy.deadlineAt, locale) })}</Badge> : null}
        </div>
      </div>
      <ArrowRight className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-1" aria-hidden />
    </Link>
  );
}

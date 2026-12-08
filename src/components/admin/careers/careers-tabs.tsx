import { Briefcase, Users } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** "Vacancies | Applicants" switcher shown above both careers lists (a plain server component). */
export function CareersTabs({ active, showVacancies = true, showApplicants = true }: { active: "vacancies" | "applicants"; showVacancies?: boolean; showApplicants?: boolean }) {
  const tabs = [
    { key: "vacancies", href: "/admin/careers", label: "Vacancies", icon: Briefcase, show: showVacancies },
    { key: "applicants", href: "/admin/careers/applicants", label: "Applicants", icon: Users, show: showApplicants },
  ] as const;

  return (
    <nav aria-label="Careers sections" className="mb-5 flex gap-1 border-b border-line">
      {tabs
        .filter((t) => t.show)
        .map((t) => (
          <Link
            key={t.key}
            href={t.href}
            aria-current={active === t.key ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
              active === t.key ? "border-crimson text-foreground" : "border-transparent text-muted hover:text-foreground",
            )}
          >
            <t.icon className="size-4" aria-hidden />
            {t.label}
          </Link>
        ))}
    </nav>
  );
}

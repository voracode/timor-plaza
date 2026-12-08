"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { localeLabels, locales } from "@/i18n/routing";
import { cn } from "@/lib/utils";

/** EN · TET · PT · ID — short codes keep the header compact; the full name is the accessible label. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("Language");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <nav aria-label={t("switchTo")} className={className}>
      <ul className="flex items-center gap-0.5 rounded-full border border-line bg-surface p-0.5 text-xs">
        {locales.map((locale) => (
          <li key={locale}>
            <Link
              href={pathname}
              locale={locale}
              hrefLang={locale}
              lang={locale}
              title={localeLabels[locale]}
              aria-label={localeLabels[locale]}
              aria-current={locale === current ? "true" : undefined}
              className={cn(
                "block rounded-full px-2.5 py-1.5 font-semibold uppercase transition-colors",
                locale === current ? "bg-foreground text-background" : "text-muted hover:bg-line/70 hover:text-foreground",
              )}
            >
              {locale}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

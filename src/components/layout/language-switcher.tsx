"use client";

import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ComponentType, type SVGProps } from "react";
import GB from "country-flag-icons/react/3x2/GB";
import ID from "country-flag-icons/react/3x2/ID";
import JP from "country-flag-icons/react/3x2/JP";
import KH from "country-flag-icons/react/3x2/KH";
import KR from "country-flag-icons/react/3x2/KR";
import LA from "country-flag-icons/react/3x2/LA";
import MM from "country-flag-icons/react/3x2/MM";
import MY from "country-flag-icons/react/3x2/MY";
import PH from "country-flag-icons/react/3x2/PH";
import PT from "country-flag-icons/react/3x2/PT";
import TH from "country-flag-icons/react/3x2/TH";
import TL from "country-flag-icons/react/3x2/TL";
import VN from "country-flag-icons/react/3x2/VN";
import { Link, usePathname } from "@/i18n/navigation";
import { localeFlags, localeLabels, locales, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Flag = ComponentType<SVGProps<SVGSVGElement>>;
const FLAGS: Record<(typeof localeFlags)[Locale], Flag> = { GB, TL, PT, ID, MY, PH, KH, MM, TH, LA, VN, KR, JP } as unknown as Record<(typeof localeFlags)[Locale], Flag>;

function FlagIcon({ locale, className }: { locale: Locale; className?: string }) {
  const Icon = FLAGS[localeFlags[locale]];
  return <Icon aria-hidden focusable="false" className={cn("h-[1.125rem] w-6 shrink-0 rounded-[3px] shadow-[0_0_0_1px_rgba(15,23,42,0.18)]", className)} />;
}

/**
 * Language menu: a compact trigger (current flag + code) that opens a two-column panel of every
 * language by its own name. Each entry is a real link to the same page in that language, so it
 * works for crawlers and with the keyboard; Esc, an outside click or choosing a language closes it.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("Language");
  const current = useLocale() as Locale;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${t("switchTo")}: ${localeLabels[current]}`}
        className="flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-xs font-bold tracking-wide uppercase transition-colors hover:bg-line/60 sm:gap-2 sm:px-3"
      >
        <FlagIcon locale={current} />
        <span aria-hidden className="hidden sm:inline">
          {current}
        </span>
        <ChevronDown className={cn("size-3.5 text-muted transition-transform duration-200", open && "rotate-180")} aria-hidden />
      </button>

      {/* Always in the markup (hidden until opened) so every language link is crawlable. */}
      <nav
          id={panelId}
          hidden={!open}
          aria-label={t("switchTo")}
          className="fixed inset-x-3 top-[4.25rem] z-50 rounded-3xl border border-line bg-surface p-2.5 shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[34rem] sm:p-3"
        >
          <ul className="grid grid-cols-2 gap-1">
            {locales.map((locale) => {
              const active = locale === current;
              return (
                <li key={locale}>
                  <Link
                    href={pathname}
                    locale={locale}
                    hrefLang={locale}
                    lang={locale}
                    aria-current={active ? "true" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-2xl px-2.5 py-3 text-sm leading-snug font-medium transition-colors sm:gap-3 sm:px-3 sm:text-[15px]",
                      active ? "bg-foreground text-background" : "hover:bg-line/70",
                    )}
                  >
                    <FlagIcon locale={locale} className="h-5 w-7" />
                    <span className="min-w-0">{localeLabels[locale]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
      </nav>
    </div>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { primaryNav } from "@/config/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Is `href` the current section? `/` only matches itself; others match their sub-pages too. */
export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLinks({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  return (
    <nav aria-label={t("primaryLabel")} className={className}>
      <ul className="flex flex-col gap-1 xl:flex-row xl:items-center xl:gap-0.5">
        {primaryNav.map(({ key, href, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={key}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                  active ? "bg-foreground text-background" : "text-muted hover:bg-line/70 hover:text-foreground",
                )}
              >
                {/* Icons are shown in the mobile menu and on very wide screens; in between there is no room. */}
                <Icon className="size-4 xl:hidden 2xl:block" aria-hidden />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

"use client";

import { Menu, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useSearchPalette } from "@/components/search/search-provider";
import { usePathname } from "@/i18n/navigation";
import { NavLinks } from "./nav-links";
import { LanguageSwitcher } from "./language-switcher";

/** The ⌘K / Ctrl K button. The platform is only known in the browser, so the hint starts neutral. */
export function SearchButton() {
  const t = useTranslations("Search");
  const { open } = useSearchPalette();
  const [mac, setMac] = useState<boolean | null>(null);

  useEffect(() => {
    // Platform is only known in the browser; one post-mount update avoids a hydration mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);

  return (
    <button
      type="button"
      onClick={() => open()}
      aria-label={t("open")}
      className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm text-muted transition-colors hover:text-foreground sm:pr-2"
    >
      <Search className="size-4" aria-hidden />
      <span className="hidden 2xl:inline">{t("open")}</span>
      <kbd className="hidden rounded-md border border-line bg-background px-1.5 py-0.5 font-sans text-[11px] font-semibold md:inline" aria-hidden>
        {mac === null ? "Ctrl K" : mac ? "⌘K" : "Ctrl K"}
      </kbd>
    </button>
  );
}

/** Hamburger + slide-down panel for small screens. Closes on navigation and on Esc. */
export function MobileMenu() {
  const t = useTranslations("Nav");
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);

  // Close when the route changes (state derived during render, not in an effect).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="xl:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? t("closeMenu") : t("menu")}
        className="flex size-10 items-center justify-center rounded-full border border-line bg-surface"
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
      </button>

      {open ? (
        <div id="mobile-menu" className="absolute inset-x-0 top-full border-b border-line bg-background px-4 pt-2 pb-6 shadow-xl">
          <NavLinks onNavigate={() => setOpen(false)} />
          <div className="mt-4 flex justify-start">
            <LanguageSwitcher />
          </div>
        </div>
      ) : null}
    </div>
  );
}

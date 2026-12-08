import { getTranslations } from "next-intl/server";
import { LogoMark } from "@/components/brand/logo-mark";
import { Container } from "@/components/ui/layout";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./language-switcher";
import { MobileMenu, SearchButton } from "./header-actions";
import { NavLinks } from "./nav-links";

export async function SiteHeader() {
  const brand = await getTranslations("Brand");

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-background/85 backdrop-blur-md">
      <Container className="relative flex h-16 items-center gap-3 lg:gap-6">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label={brand("logoAlt")}>
          <LogoMark className="size-9" />
          <span className="leading-none">
            <span className="block text-[15px] font-extrabold tracking-[0.12em] uppercase">{brand("name")}</span>
            <span className="mt-1 block text-[11px] font-medium tracking-[0.18em] text-muted uppercase">{brand("tagline")}</span>
          </span>
        </Link>

        <NavLinks className="hidden xl:block" />

        <div className="ml-auto flex items-center gap-2">
          <SearchButton />
          <LanguageSwitcher className="hidden xl:block" />
          <MobileMenu />
        </div>
      </Container>
    </header>
  );
}

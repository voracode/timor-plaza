import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Section switcher rendered as links (e.g. Corporate | Leasing); the current page is `aria-current`. */
export function TabsNav({
  label,
  tabs,
  className,
}: {
  label: string;
  tabs: { href: string; label: string; active: boolean; count?: number }[];
  className?: string;
}) {
  return (
    <nav aria-label={label} className={className}>
      {/* Inside <PageHero> (a `group/hero`) the tabs are glass-on-photo; elsewhere they are plain. */}
      <ul className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 group-data-[hero-dark]/hero:border-white/25 group-data-[hero-dark]/hero:bg-white/10 group-data-[hero-dark]/hero:backdrop-blur">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "block rounded-full px-5 py-2 text-sm font-semibold whitespace-nowrap transition-colors",
                tab.active
                  ? "bg-foreground text-background group-data-[hero-dark]/hero:bg-white group-data-[hero-dark]/hero:text-slate-deep"
                  : "text-muted hover:text-foreground group-data-[hero-dark]/hero:text-slate-200 group-data-[hero-dark]/hero:hover:text-white",
              )}
            >
              {tab.label}
              {tab.count !== undefined ? <span className="ms-2 text-xs opacity-60">{tab.count}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

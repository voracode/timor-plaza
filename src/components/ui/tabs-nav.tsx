import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Section switcher rendered as links (e.g. Corporate | Leasing); the current page is `aria-current`. */
export function TabsNav({
  label,
  tabs,
  className,
}: {
  label: string;
  tabs: { href: string; label: string; active: boolean }[];
  className?: string;
}) {
  return (
    <nav aria-label={label} className={className}>
      <ul className="inline-flex gap-1 rounded-full border border-line bg-surface p-1">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "block rounded-full px-5 py-2 text-sm font-semibold transition-colors",
                tab.active ? "bg-foreground text-background" : "text-muted hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

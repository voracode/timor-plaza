import { Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import type { TenantCard as Tenant } from "@/server/public/types";
import { OpenBadge } from "./open-badge";
import { TenantLogo } from "./tenant-logo";

/** `Mall · L1`, `CBD 10`, … (null when the placement is not known yet). */
export function placementTag(t: Pick<Tenant, "building" | "floor">): string | null {
  if (!t.building) return null;
  return t.floor ? `${t.building.shortName} · ${t.floor}` : t.building.shortName;
}

/** One tile of the Stores & Dining / Corporate directory grid. */
export async function TenantCard({
  tenant,
  scope,
  priority = false,
}: {
  tenant: Tenant;
  scope: "stores" | "corporate";
  priority?: boolean;
}) {
  const common = await getTranslations("Common");
  const tag = placementTag(tenant);
  const href = scope === "corporate" ? `/corporate/${tenant.slug}` : `/stores/${tenant.slug}`;

  return (
    <Link
      href={href}
      className="group flex h-full flex-col rounded-card border border-line bg-surface p-3 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
    >
      <TenantLogo name={tenant.name} logoUrl={tenant.logoUrl} priority={priority} />
      <div className="flex flex-1 flex-col gap-2 px-1.5 pt-3 pb-1.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug text-balance group-hover:underline">{tenant.name}</h3>
          {tenant.isFeatured ? (
            <Star className="mt-0.5 size-4 shrink-0 fill-amber text-amber" aria-label={common("featured")} />
          ) : null}
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {tenant.category ? <Badge tone="teal">{tenant.category.name}</Badge> : null}
          {tag ? <Badge tone="ocean">{tag}</Badge> : null}
          <OpenBadge hours={tenant.openingHours} />
        </div>
      </div>
    </Link>
  );
}

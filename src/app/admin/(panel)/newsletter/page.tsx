import { Download, MailCheck, MailX, Users } from "lucide-react";
import type { Metadata } from "next";
import { Card, PageHeader, Pagination, StatCard, listHref } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { parseListQuery, type RawSearchParams } from "@/components/admin/happenings/params";
import { SubscribersTable } from "@/components/admin/newsletter/subscribers-table";
import { buttonVariants } from "@/components/ui/button";
import { requirePagePermission } from "@/lib/auth-guards";
import { can } from "@/lib/rbac";
import { subscriberListQuerySchema } from "@/lib/validation/admin";
import { listSubscribers } from "@/server/admin/newsletter";

export const metadata: Metadata = { title: "Newsletter" };

export default async function NewsletterPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const user = await requirePagePermission("newsletter:read");
  const sp = await searchParams;
  const query = parseListQuery(subscriberListQuerySchema, sp);
  const page = await listSubscribers(query);

  const filtered = Boolean(query.q || query.active);
  const exportParams = new URLSearchParams();
  if (query.active) exportParams.set("active", query.active);
  if (query.q) exportParams.set("q", query.q);
  const exportHref = `/api/admin/newsletter/export${exportParams.size ? `?${exportParams}` : ""}`;

  return (
    <>
      <PageHeader
        title="Newsletter"
        description="People who subscribed through the website. Export respects the current search and status filter."
        actions={
          can(user.role, "newsletter:export") ? (
            <a href={exportHref} download className={buttonVariants({ variant: "outline" })}>
              <Download className="size-4" aria-hidden />
              Export CSV
            </a>
          ) : undefined
        }
      />

      <section aria-label="Subscriber counts" className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active subscribers" value={page.activeSubscribers} hint="Receiving the newsletter" icon={<MailCheck className="size-5" />} tone="emerald" />
        <StatCard label={filtered ? "Matching this view" : "All subscribers"} value={page.total} hint={filtered ? "With the current filters" : "Active and unsubscribed"} icon={<Users className="size-5" />} tone="ocean" />
        {!filtered ? <StatCard label="Unsubscribed" value={Math.max(0, page.total - page.activeSubscribers)} hint="Kept on file, not mailed" icon={<MailX className="size-5" />} tone="amber" /> : null}
      </section>

      <Card>
        <FilterBar
          searchPlaceholder="Search email…"
          filters={[
            {
              name: "active",
              label: "Status",
              allLabel: "All subscribers",
              options: [
                { value: "true", label: "Active" },
                { value: "false", label: "Unsubscribed" },
              ],
            },
          ]}
        />
        <SubscribersTable
          filtered={filtered}
          rows={page.items.map((s) => ({
            id: s.id,
            email: s.email,
            locale: s.locale,
            isActive: s.isActive,
            subscribedAt: s.subscribedAt.toISOString(),
            unsubscribedAt: s.unsubscribedAt ? s.unsubscribedAt.toISOString() : null,
          }))}
        />
        <Pagination page={page.page} totalPages={page.totalPages} total={page.total} pageSize={page.pageSize} hrefFor={(p) => listHref("/admin/newsletter", sp, { page: p })} />
      </Card>
    </>
  );
}

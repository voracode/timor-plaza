import { Briefcase, Building2, CalendarDays, Inbox, Landmark, Store, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ApplicationsChart, InquiryTrendChart } from "@/components/admin/dashboard-charts";
import { Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard, humanize } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { formatUsd } from "@/lib/format";
import { adminCtx } from "@/server/admin/context";
import { dashboardSummary } from "@/server/admin/analytics";

export const metadata: Metadata = { title: "Dashboard" };

const STAGE_ORDER = ["NEW", "CONTACTED", "SITE_VISIT", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST"];

export default async function DashboardPage() {
  const user = await requirePagePermission("dashboard:read");
  const summary = await dashboardSummary(adminCtx(user, await headers()));
  const { kpis, charts, leasingPipeline } = summary;
  const first = user.name.split(/\s+/)[0];

  const pipeline = [...(leasingPipeline ?? [])].sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage));
  const maxCount = Math.max(1, ...pipeline.map((p) => p.count));

  return (
    <>
      <PageHeader title={`Welcome back, ${first}`} description="A live summary of Timor Plaza. Figures follow your role's access; times are Dili time." />

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {kpis.activeStores !== undefined ? <StatCard label="Stores & dining" value={kpis.activeStores} hint="Active listings" icon={<Store className="size-5" />} tone="ocean" /> : null}
        {kpis.corporateTenants !== undefined ? <StatCard label="Corporate & embassies" value={kpis.corporateTenants} hint="Active tenants" icon={<Landmark className="size-5" />} tone="teal" /> : null}
        {kpis.activePromos !== undefined ? <StatCard label="Live promos & events" value={kpis.activePromos} hint="Published and not expired" icon={<CalendarDays className="size-5" />} tone="amber" /> : null}
        {kpis.openVacancies !== undefined ? <StatCard label="Open vacancies" value={kpis.openVacancies} hint="Accepting applications" icon={<Briefcase className="size-5" />} tone="emerald" /> : null}
        {kpis.unreadInquiries !== undefined ? (
          <Link href="/admin/inquiries?status=NEW" className="block rounded-2xl focus-visible:outline-offset-4">
            <StatCard label="Unread inquiries" value={kpis.unreadInquiries} hint="Status: new" icon={<Inbox className="size-5" />} tone="crimson" />
          </Link>
        ) : null}
        {kpis.leasingPipelineUsd !== undefined ? <StatCard label="Leasing pipeline" value={formatUsd(kpis.leasingPipelineUsd)} hint="Per month, open leads" icon={<Wallet className="size-5" />} tone="emerald" /> : null}
      </section>

      {pipeline.length ? (
        <Card className="mt-6">
          <CardHeader title="Leasing pipeline" description="Leads by stage, with their monthly value (unit rate, else the lead's budget)." actions={<Link href="/admin/inquiries?type=LEASING" className="text-sm font-semibold text-ocean-ink hover:underline">Open the CRM</Link>} />
          <CardBody>
            <ul className="space-y-3">
              {pipeline.map((p) => (
                <li key={p.stage} className="grid grid-cols-[8rem_1fr_auto] items-center gap-4 text-sm">
                  <span className="font-medium">{humanize(p.stage)}</span>
                  <span className="h-3 overflow-hidden rounded-full bg-line/70">
                    <span className="block h-full rounded-full bg-gradient-to-r from-mark-blue to-mark-green" style={{ width: `${Math.max(4, (p.count / maxCount) * 100)}%` }} />
                  </span>
                  <span className="text-right tabular-nums">
                    <b>{p.count}</b> <span className="text-muted">· {formatUsd(p.valueUsd)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}

      {charts ? (
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader title="Inquiries by department" description="Last 30 days (Dili calendar days)" />
            <CardBody>{charts.inquiriesByDay.length ? <InquiryTrendChart data={charts.inquiriesByDay} /> : <EmptyState title="No inquiries yet" description="They will appear here as visitors write in." />}</CardBody>
          </Card>
          <Card>
            <CardHeader title="Applications by department" description="Last 30 days, including the talent pool" />
            <CardBody>{charts.applicationsByDepartment.length ? <ApplicationsChart data={charts.applicationsByDepartment} /> : <EmptyState title="No applications yet" icon={<Building2 className="size-6" />} />}</CardBody>
          </Card>
          <Card className="xl:col-span-2">
            <CardHeader title="Top searches" description="What visitors look for in the site search (last 30 days)" />
            {charts.topSearches.length ? (
              <ol className="divide-y divide-line">
                {charts.topSearches.map((s, i) => (
                  <li key={s.query} className="flex items-center gap-4 px-5 py-3 text-sm">
                    <span className="w-6 text-muted tabular-nums">{i + 1}</span>
                    <span className="flex-1 font-medium">{s.query}</span>
                    <span className="text-muted">{s.avgResults === 0 ? <b className="text-crimson-ink">no results</b> : `${s.avgResults} results`}</span>
                    <span className="w-16 text-right font-semibold tabular-nums">{s.count}×</span>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState title="No searches recorded yet" />
            )}
          </Card>
        </div>
      ) : null}
    </>
  );
}

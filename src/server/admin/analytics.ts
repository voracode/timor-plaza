import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { DILI_TIME_ZONE, formatDiliClock } from "@/lib/format";
import { canAny } from "@/lib/rbac";
import type { AdminCtx } from "./context";

/**
 * Dashboard data. Every figure is gated by the role's permissions: a KPI is
 * shown only if the role may read that module (or holds analytics:read, i.e.
 * SUPER_ADMIN and VIEWER_AUDITOR see everything). Days are bucketed in
 * Asia/Dili so "today" matches what staff on the ground see.
 */

const OPEN_STAGES = ["NEW", "CONTACTED", "SITE_VISIT", "NEGOTIATION"] as const;
const CHART_DAYS = 30;

interface Kpis {
  activeStores?: number;
  corporateTenants?: number;
  activePromos?: number;
  openVacancies?: number;
  unreadInquiries?: number;
  /** Monthly USD value of open leasing leads (space rate, else the lead's stated budget). */
  leasingPipelineUsd?: string;
}

export async function dashboardSummary(ctx: AdminCtx, now = new Date()) {
  const db = getDb();
  const role = ctx.actor.role;
  const sees = (...perms: Parameters<typeof canAny>[1]) => canAny(role, [...perms, "analytics:read"]);

  const kpis: Kpis = {};
  const jobs: Promise<void>[] = [];

  if (sees("directory:read")) {
    jobs.push(
      db.tenant
        .count({ where: { isActive: true, tenantType: { in: ["RETAIL", "DINING", "BANK_ATM", "HOTEL_VENUE"] } } })
        .then((n) => void (kpis.activeStores = n)),
      db.tenant
        .count({ where: { isActive: true, tenantType: { in: ["CORPORATE", "EMBASSY"] } } })
        .then((n) => void (kpis.corporateTenants = n)),
    );
  }
  if (sees("content:read")) {
    jobs.push(
      db.eventPromo
        .count({ where: { status: "PUBLISHED", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } })
        .then((n) => void (kpis.activePromos = n)),
    );
  }
  if (sees("vacancy:read")) {
    jobs.push(
      db.jobVacancy
        .count({ where: { status: "OPEN", OR: [{ deadlineAt: null }, { deadlineAt: { gt: now } }] } })
        .then((n) => void (kpis.openVacancies = n)),
    );
  }
  if (sees("inquiry:read", "leasingInquiry:read")) {
    const types: ("CONTACT" | "EVENT_BOOKING" | "HOTEL_GROUP" | "LEASING")[] = [];
    if (sees("inquiry:read")) types.push("CONTACT", "EVENT_BOOKING", "HOTEL_GROUP");
    if (sees("leasingInquiry:read")) types.push("LEASING");
    jobs.push(db.inquiry.count({ where: { status: "NEW", type: { in: types } } }).then((n) => void (kpis.unreadInquiries = n)));
  }

  let pipeline: { stage: string; count: number; valueUsd: string }[] | undefined;
  if (sees("leasingInquiry:read")) {
    jobs.push(
      db
        .$queryRaw<{ stage: string; count: number; value: string }[]>(Prisma.sql`
          SELECT i."leadStage"::text AS stage, count(*)::int AS count,
                 COALESCE(SUM(COALESCE(s."monthlyRateUsd", i."budgetUsd", 0)), 0)::text AS value
          FROM "Inquiry" i
          LEFT JOIN "LeasingSpace" s ON s.id = i."leasingSpaceId"
          WHERE i.type = 'LEASING' AND i."leadStage" IS NOT NULL
          GROUP BY i."leadStage"`)
        .then((rows) => {
          pipeline = rows.map((r) => ({ stage: r.stage, count: r.count, valueUsd: r.value }));
          const open = rows.filter((r) => (OPEN_STAGES as readonly string[]).includes(r.stage));
          kpis.leasingPipelineUsd = open.reduce((sum, r) => sum + Number(r.value), 0).toFixed(2);
        }),
    );
  }

  // Charts: analytics:read only (SUPER_ADMIN, VIEWER_AUDITOR).
  let charts:
    | {
        inquiriesByDay: { day: string; department: string; count: number }[];
        applicationsByDepartment: { department: string; count: number }[];
        topSearches: { query: string; count: number; avgResults: number }[];
      }
    | undefined;

  if (canAny(role, ["analytics:read"])) {
    const since = new Date(now.getTime() - CHART_DAYS * 86_400_000);
    jobs.push(
      Promise.all([
        db.$queryRaw<{ day: string; department: string; count: number }[]>(Prisma.sql`
          SELECT to_char(date_trunc('day', i."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${DILI_TIME_ZONE}), 'YYYY-MM-DD') AS day,
                 i.department::text AS department, count(*)::int AS count
          FROM "Inquiry" i WHERE i."createdAt" >= ${since}
          GROUP BY 1, 2 ORDER BY 1, 2`),
        db.$queryRaw<{ department: string; count: number }[]>(Prisma.sql`
          SELECT COALESCE(c."nameEn", 'Talent Pool') AS department, count(*)::int AS count
          FROM "JobApplication" a
          LEFT JOIN "JobVacancy" v ON v.id = a."vacancyId"
          LEFT JOIN "Category" c ON c.id = v."departmentId"
          WHERE a."createdAt" >= ${since}
          GROUP BY 1 ORDER BY count DESC`),
        db.$queryRaw<{ query: string; count: number; avgResults: number }[]>(Prisma.sql`
          SELECT query, count(*)::int AS count, round(avg("resultCount"))::int AS "avgResults"
          FROM "SearchLog" WHERE "createdAt" >= ${since}
          GROUP BY query ORDER BY count DESC, query LIMIT 10`),
      ]).then(([inquiriesByDay, applicationsByDepartment, topSearches]) => {
        charts = { inquiriesByDay, applicationsByDepartment, topSearches };
      }),
    );
  }

  await Promise.all(jobs);

  return {
    generatedAt: now.toISOString(),
    diliClock: formatDiliClock(now),
    timeZone: DILI_TIME_ZONE,
    currency: "USD",
    kpis,
    leasingPipeline: pipeline,
    charts,
  };
}

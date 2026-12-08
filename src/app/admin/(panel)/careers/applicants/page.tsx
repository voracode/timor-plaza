import type { Metadata } from "next";
import { ApplicantBoard } from "@/components/admin/careers/applicant-board";
import { CareersTabs } from "@/components/admin/careers/careers-tabs";
import { matchesDepartment, toApplicantItem } from "@/components/admin/careers/pipeline";
import { FilterBar } from "@/components/admin/filter-bar";
import { Card, PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { can } from "@/lib/rbac";
import { applicationListQuerySchema, vacancyListQuerySchema } from "@/lib/validation/admin";
import { listCategories } from "@/server/admin/buildings";
import { listApplications, listVacancies } from "@/server/admin/careers";

export const metadata: Metadata = { title: "Applicants" };

/** Largest page the API allows: the board needs every card of a column in one go. */
const WINDOW = 100;

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function ApplicantsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requirePagePermission("application:read");
  const sp = await searchParams;

  const parsed = applicationListQuerySchema.safeParse({ q: first(sp.q), vacancyId: first(sp.vacancyId), pool: first(sp.pool), page: 1, pageSize: WINDOW });
  const query = parsed.success ? parsed.data : applicationListQuerySchema.parse({ page: 1, pageSize: WINDOW });

  const canVacancies = can(user.role, "vacancy:read");
  const [result, departments, vacancies] = await Promise.all([
    listApplications(query),
    listCategories("JOB_DEPARTMENT"),
    canVacancies ? listVacancies(vacancyListQuerySchema.parse({ page: 1, pageSize: WINDOW })) : Promise.resolve(null),
  ]);

  // The list API has no department filter: match on the department name of the vacancy / preferred department.
  const departmentId = first(sp.departmentId);
  const departmentName = departments.find((d) => d.id === departmentId)?.nameEn ?? null;
  const items = result.items.map(toApplicantItem).filter((i) => matchesDepartment(i, departmentName));
  const truncated = result.total > result.items.length;

  return (
    <>
      <PageHeader title="Applicants" description="Every application, from new to hired. Move people through the pipeline; open a card for the CV and HR notes." />
      <CareersTabs active="applicants" showVacancies={canVacancies} />

      <Card className="mb-5">
        <FilterBar
          searchPlaceholder="Search name, email or phone…"
          filters={[
            ...(vacancies ? [{ name: "vacancyId", label: "Vacancy", allLabel: "All vacancies", options: vacancies.items.map((v) => ({ value: v.id, label: v.status === "OPEN" ? v.title : `${v.title} (${v.status.toLowerCase()})` })) }] : []),
            { name: "departmentId", label: "Department", allLabel: "All departments", options: departments.map((d) => ({ value: d.id, label: d.nameEn })) },
            { name: "pool", label: "Source", allLabel: "All sources", options: [{ value: "talent-pool", label: "Talent pool only" }] },
          ]}
        />
      </Card>

      <ApplicantBoard items={items} total={truncated ? result.total : items.length} />
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VacancyForm, type VacancyDraft } from "@/components/admin/careers/vacancy-form";
import { Card, CardBody, PageHeader, StatusBadge } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { ApiError } from "@/lib/http/errors";
import { can } from "@/lib/rbac";
import { sanitizeRichText } from "@/lib/sanitize";
import { listCategories } from "@/server/admin/buildings";
import { getVacancy } from "@/server/admin/careers";

export const metadata: Metadata = { title: "Vacancy" };

export default async function VacancyPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePagePermission("vacancy:read");
  const { id } = await params;

  const [vacancy, departments] = await Promise.all([
    getVacancy(id).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound();
      throw error;
    }),
    listCategories("JOB_DEPARTMENT"),
  ]);

  // Rich text is already sanitised on save; do it again so the read-only view never trusts stored HTML.
  const clean = (html: string | null) => (html ? sanitizeRichText(html) : "");

  const initial: VacancyDraft = {
    title: vacancy.title,
    slug: vacancy.slug,
    departmentId: vacancy.departmentId,
    location: vacancy.location,
    employmentType: vacancy.employmentType,
    status: vacancy.status,
    deadlineAt: vacancy.deadlineAt ? vacancy.deadlineAt.toISOString() : "",
    salaryMinUsd: vacancy.salaryMinUsd ? vacancy.salaryMinUsd.toString() : "",
    salaryMaxUsd: vacancy.salaryMaxUsd ? vacancy.salaryMaxUsd.toString() : "",
    mandarinRequired: vacancy.mandarinRequired,
    sortOrder: String(vacancy.sortOrder),
    descriptionEn: clean(vacancy.descriptionEn),
    descriptionTet: clean(vacancy.descriptionTet),
    requirementsEn: clean(vacancy.requirementsEn),
    requirementsTet: clean(vacancy.requirementsTet),
  };

  // A department that was deactivated after the vacancy was created still needs to show.
  const options = departments.map((d) => ({ id: d.id, name: d.nameEn }));
  if (!options.some((o) => o.id === vacancy.departmentId)) options.push({ id: vacancy.departmentId, name: vacancy.department.nameEn });

  return (
    <>
      <PageHeader
        title={vacancy.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={vacancy.status} />
            <span>{vacancy.department.nameEn}</span>
          </span>
        }
        back={{ href: "/admin/careers", label: "Vacancies" }}
      />
      <Card>
        <CardBody>
          <VacancyForm
            key={vacancy.id}
            vacancyId={vacancy.id}
            initial={initial}
            departments={options}
            canEdit={can(user.role, "vacancy:update")}
            canDelete={can(user.role, "vacancy:delete")}
            applicationCount={vacancy._count.applications}
            canViewApplicants={can(user.role, "application:read")}
          />
        </CardBody>
      </Card>
    </>
  );
}

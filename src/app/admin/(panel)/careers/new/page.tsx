import type { Metadata } from "next";
import { EMPTY_VACANCY, VacancyForm } from "@/components/admin/careers/vacancy-form";
import { Card, CardBody, PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { listCategories } from "@/server/admin/buildings";

export const metadata: Metadata = { title: "New vacancy" };

export default async function NewVacancyPage() {
  await requirePagePermission("vacancy:create");
  const departments = await listCategories("JOB_DEPARTMENT");

  return (
    <>
      <PageHeader title="New vacancy" description="Save it as a draft first, then set it to Open when it is ready to publish." back={{ href: "/admin/careers", label: "Vacancies" }} />
      <Card>
        <CardBody>
          <VacancyForm initial={EMPTY_VACANCY} departments={departments.map((d) => ({ id: d.id, name: d.nameEn }))} canEdit canDelete={false} />
        </CardBody>
      </Card>
    </>
  );
}

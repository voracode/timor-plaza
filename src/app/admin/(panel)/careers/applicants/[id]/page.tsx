import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApplicantDetail, type ApplicantDetailData } from "@/components/admin/careers/applicant-detail";
import { ApplicantStatusBadge } from "@/components/admin/careers/applicant-status-badge";
import { isApplicationStatus } from "@/components/admin/careers/pipeline";
import { PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { ApiError } from "@/lib/http/errors";
import { getApplication } from "@/server/admin/careers";

export const metadata: Metadata = { title: "Applicant" };

export default async function ApplicantPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("application:read");
  const { id } = await params;

  const application = await getApplication(id).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });

  const status = isApplicationStatus(application.status) ? application.status : "NEW";
  const data: ApplicantDetailData = {
    id: application.id,
    fullName: application.fullName,
    email: application.email,
    phone: application.phone,
    status,
    locale: application.locale,
    coverLetter: application.coverLetter,
    hrNotes: application.hrNotes,
    createdAt: application.createdAt.toISOString(),
    consentGivenAt: application.consentGivenAt.toISOString(),
    vacancy: application.vacancy
      ? { id: application.vacancy.id, title: application.vacancy.title, departmentName: application.vacancy.department.nameEn, mandarinRequired: application.vacancy.mandarinRequired }
      : null,
    preferredDepartment: application.departmentInterest?.nameEn ?? null,
    resume: { name: application.resumeOriginalName, mimeType: application.resumeMimeType, sizeBytes: application.resumeSizeBytes },
    reviewedBy: application.reviewedBy?.name ?? null,
  };

  return (
    <>
      <PageHeader
        title={application.fullName}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <ApplicantStatusBadge status={status} />
            <span>{application.vacancy ? application.vacancy.title : "Talent Pool application"}</span>
          </span>
        }
        back={{ href: "/admin/careers/applicants", label: "Applicants" }}
      />
      <ApplicantDetail key={application.id} data={data} />
    </>
  );
}

import "server-only";
import { after } from "next/server";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { notifyNewApplication } from "@/lib/notify";
import { getStorage, newStorageKey } from "@/lib/storage";
import { validateUpload } from "@/lib/upload-validation";
import type { ApplicationFields } from "@/lib/validation/public";
import type { RequestMeta } from "./inquiries";

const DUPLICATE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Public job application (or general Talent Pool submission when no vacancy is given).
 *
 * The résumé is validated by content, stored in the PRIVATE bucket under a
 * random key, and can only be read back through the audited, RBAC-protected
 * admin route. If the database write fails the stored file is removed again.
 */
export async function applyForJob(
  fields: ApplicationFields,
  resume: File,
  meta: RequestMeta,
): Promise<{ stored: boolean }> {
  if (fields.hp) return { stored: false };

  const db = getDb();
  const validated = await validateUpload(resume, "resume");

  let vacancy = null;
  if (fields.vacancySlug) {
    vacancy = await db.jobVacancy.findUnique({
      where: { slug: fields.vacancySlug },
      include: { department: { select: { nameEn: true } } },
    });
    const closed =
      !vacancy ||
      vacancy.status !== "OPEN" ||
      (vacancy.deadlineAt !== null && vacancy.deadlineAt.getTime() <= Date.now());
    if (closed) throw Errors.notFound("Open vacancy");
  }

  let departmentInterestId: string | null = null;
  if (!vacancy && fields.departmentInterest) {
    const department = await db.category.findUnique({
      where: { kind_slug: { kind: "JOB_DEPARTMENT", slug: fields.departmentInterest } },
      select: { id: true },
    });
    if (!department) throw Errors.validation({ departmentInterest: ["Unknown department"] });
    departmentInterestId = department.id;
  }

  const duplicate = await db.jobApplication.findFirst({
    where: {
      email: fields.email,
      vacancyId: vacancy?.id ?? null,
      createdAt: { gt: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
    },
    select: { id: true },
  });
  if (duplicate) throw Errors.conflict("You have already applied recently. Our HR team will be in touch.");

  const storage = getStorage();
  const key = newStorageKey(`resumes/${new Date().getUTCFullYear()}`, "", validated.ext);
  await storage.put({ bucket: "private", key, body: validated.buffer, contentType: validated.contentType });

  let application;
  try {
    application = await db.jobApplication.create({
      data: {
        vacancyId: vacancy?.id ?? null,
        departmentInterestId,
        fullName: fields.fullName,
        email: fields.email,
        phone: fields.phone,
        coverLetter: fields.coverLetter ?? null,
        locale: fields.locale,
        resumeStorageKey: key,
        resumeOriginalName: validated.originalName,
        resumeMimeType: validated.contentType,
        resumeSizeBytes: validated.size,
        consentGivenAt: new Date(),
        ipAddress: meta.ip === "unknown" ? null : meta.ip,
      },
    });
  } catch (error) {
    await storage.delete("private", key).catch(() => undefined);
    throw error;
  }

  after(() =>
    notifyNewApplication({
      id: application.id,
      fullName: application.fullName,
      email: application.email,
      phone: application.phone ?? fields.phone,
      vacancyTitle: vacancy?.title ?? null,
      departmentName: vacancy?.department.nameEn ?? null,
      mandarinRequired: vacancy?.mandarinRequired ?? false,
      createdAt: application.createdAt,
      locale: fields.locale,
    }),
  );

  return { stored: true };
}

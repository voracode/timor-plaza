import "server-only";
import { after } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { applicantStatusEmail } from "@/lib/notify/templates";
import { sendMail } from "@/lib/notify/transports";
import { getStorage } from "@/lib/storage";
import type {
  applicationListQuerySchema,
  applicationUpdateSchema,
  vacancyCreateSchema,
  vacancyListQuerySchema,
  vacancyUpdateSchema,
} from "@/lib/validation/admin";
import { compact, containsAny, paging, toPage, uniqueSlug, type AdminCtx } from "./context";

// ─── Vacancies ───────────────────────────────────────────────────────────────

const VACANCY_INCLUDE = {
  department: { select: { id: true, nameEn: true, slug: true } },
  _count: { select: { applications: true } },
} satisfies Prisma.JobVacancyInclude;

export async function listVacancies(query: z.infer<typeof vacancyListQuerySchema>) {
  const where: Prisma.JobVacancyWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.departmentId ? { departmentId: query.departmentId } : {}),
    ...containsAny(query.q, ["title", "slug"] as const),
  };
  const db = getDb();
  const [items, total] = await Promise.all([
    db.jobVacancy.findMany({ where, include: VACANCY_INCLUDE, orderBy: [{ status: "asc" }, { sortOrder: "asc" }, { title: "asc" }], ...paging(query) }),
    db.jobVacancy.count({ where }),
  ]);
  return toPage(items, total, query);
}

export async function getVacancy(id: string) {
  const vacancy = await getDb().jobVacancy.findUnique({ where: { id }, include: VACANCY_INCLUDE });
  if (!vacancy) throw Errors.notFound("Vacancy");
  return vacancy;
}

const salary = (n: number | null | undefined) => (n === undefined ? undefined : n === null ? null : new Prisma.Decimal(n));

async function assertDepartment(departmentId: string | undefined, db = getDb()) {
  if (!departmentId) return;
  const c = await db.category.findUnique({ where: { id: departmentId }, select: { kind: true } });
  if (!c || c.kind !== "JOB_DEPARTMENT") throw Errors.validation({ departmentId: ["Pick a job department"] });
}

export async function createVacancy(ctx: AdminCtx, input: z.infer<typeof vacancyCreateSchema>) {
  await assertDepartment(input.departmentId);
  const { salaryMinUsd, salaryMaxUsd, ...rest } = input;
  const status = input.status ?? "DRAFT";

  return getDb().$transaction(async (tx) => {
    const slug = input.slug ?? (await uniqueSlug(input.title, async (s) => !!(await tx.jobVacancy.findUnique({ where: { slug: s }, select: { id: true } })), "vacancy"));
    const vacancy = await tx.jobVacancy.create({
      data: { ...rest, slug, salaryMinUsd: salary(salaryMinUsd), salaryMaxUsd: salary(salaryMaxUsd), postedAt: status === "OPEN" ? new Date() : null },
      include: VACANCY_INCLUDE,
    });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "CREATE", entityType: "JobVacancy", entityId: vacancy.id, after: vacancy, meta: ctx.meta });
    return vacancy;
  });
}

export async function updateVacancy(ctx: AdminCtx, id: string, input: z.infer<typeof vacancyUpdateSchema>) {
  const { salaryMinUsd, salaryMaxUsd, ...rest } = input;
  const data = { ...compact(rest), ...(salaryMinUsd !== undefined ? { salaryMinUsd: salary(salaryMinUsd) } : {}), ...(salaryMaxUsd !== undefined ? { salaryMaxUsd: salary(salaryMaxUsd) } : {}) };
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");
  await assertDepartment(input.departmentId);

  return getDb().$transaction(async (tx) => {
    const before = await tx.jobVacancy.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Vacancy");
    const reopening = input.status === "OPEN" && before.status !== "OPEN";
    const after = await tx.jobVacancy.update({
      where: { id },
      data: { ...data, ...(reopening && !before.postedAt ? { postedAt: new Date() } : {}) } as Prisma.JobVacancyUncheckedUpdateInput,
      include: VACANCY_INCLUDE,
    });
    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: input.status && input.status !== before.status ? "STATUS_CHANGE" : "UPDATE",
      entityType: "JobVacancy",
      entityId: id,
      before,
      after,
      meta: ctx.meta,
    });
    return after;
  });
}

export async function deleteVacancy(ctx: AdminCtx, id: string) {
  await getDb().$transaction(async (tx) => {
    const before = await tx.jobVacancy.findUnique({ where: { id }, include: { _count: { select: { applications: true } } } });
    if (!before) throw Errors.notFound("Vacancy");
    if (before._count.applications > 0) {
      throw Errors.conflict("This vacancy has applications; close it instead of deleting it");
    }
    await tx.jobVacancy.delete({ where: { id } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "JobVacancy", entityId: id, before, meta: ctx.meta });
  });
}

// ─── Applications (mini-ATS) ─────────────────────────────────────────────────

/** Never send the private storage key to the browser. */
const APPLICATION_INCLUDE = {
  vacancy: { select: { id: true, title: true, slug: true, mandarinRequired: true, department: { select: { nameEn: true } } } },
  departmentInterest: { select: { id: true, nameEn: true } },
  reviewedBy: { select: { id: true, name: true } },
} satisfies Prisma.JobApplicationInclude;

export async function listApplications(query: z.infer<typeof applicationListQuerySchema>) {
  const where: Prisma.JobApplicationWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.vacancyId ? { vacancyId: query.vacancyId } : {}),
    ...(query.pool ? { vacancyId: null } : {}),
    ...containsAny(query.q, ["fullName", "email", "phone"] as const),
  };
  const db = getDb();
  const [items, total] = await Promise.all([
    db.jobApplication.findMany({
      where,
      include: APPLICATION_INCLUDE,
      orderBy: { createdAt: "desc" },
      omit: { resumeStorageKey: true, ipAddress: true },
      ...paging(query),
    }),
    db.jobApplication.count({ where }),
  ]);
  return toPage(items, total, query);
}

export async function getApplication(id: string) {
  const application = await getDb().jobApplication.findUnique({
    where: { id },
    include: APPLICATION_INCLUDE,
    omit: { resumeStorageKey: true, ipAddress: true },
  });
  if (!application) throw Errors.notFound("Application");
  return application;
}

export async function updateApplication(ctx: AdminCtx, id: string, input: z.infer<typeof applicationUpdateSchema>) {
  const { notifyApplicant, ...fields } = input;
  const data = compact(fields);
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");

  const result = await getDb().$transaction(async (tx) => {
    const before = await tx.jobApplication.findUnique({ where: { id }, include: { vacancy: { select: { title: true } } } });
    if (!before) throw Errors.notFound("Application");

    const updated = await tx.jobApplication.update({
      where: { id },
      data: { ...data, reviewedById: ctx.actor.id },
      include: APPLICATION_INCLUDE,
      omit: { resumeStorageKey: true, ipAddress: true },
    });
    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: input.status && input.status !== before.status ? "STATUS_CHANGE" : "UPDATE",
      entityType: "JobApplication",
      entityId: id,
      // HR notes are free text about a person: keep them out of the audit snapshot.
      before: { status: before.status, hrNotes: before.hrNotes ? "[set]" : null },
      after: { status: updated.status, hrNotes: updated.hrNotes ? "[set]" : null },
      meta: ctx.meta,
    });
    return { before, updated };
  });

  const { before, updated } = result;
  if (notifyApplicant && input.status && input.status !== before.status) {
    const mail = applicantStatusEmail(before.locale, input.status, {
      fullName: before.fullName,
      vacancyTitle: before.vacancy?.title ?? null,
    });
    if (mail) after(() => void sendMail({ to: before.email, ...mail }));
  }
  return updated;
}

/**
 * Résumé download — the ONLY way a CV leaves the private bucket.
 * Caller must hold application:download (HR_RECRUITER / SUPER_ADMIN); every
 * download is written to the audit log with who, when (Asia/Dili) and from where.
 */
export async function downloadResume(ctx: AdminCtx, id: string) {
  const db = getDb();
  const application = await db.jobApplication.findUnique({
    where: { id },
    select: { id: true, fullName: true, resumeStorageKey: true, resumeOriginalName: true, resumeMimeType: true },
  });
  if (!application) throw Errors.notFound("Application");

  const object = await getStorage().get("private", application.resumeStorageKey);
  if (!object) throw Errors.notFound("Résumé file");

  await writeAudit(db, {
    actorId: ctx.actor.id,
    action: "DOWNLOAD",
    entityType: "JobApplication",
    entityId: id,
    after: { file: application.resumeOriginalName, applicant: application.fullName },
    meta: ctx.meta,
  });

  return { body: object.body, filename: application.resumeOriginalName, contentType: application.resumeMimeType };
}

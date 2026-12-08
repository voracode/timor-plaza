import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { localize, pickLocalized } from "@/lib/localized";
import { cachedQuery } from "@/lib/public-cache";
import { sanitizeRichText } from "@/lib/sanitize";
import type { DepartmentGroup, VacancyCard, VacancyDetail } from "./types";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

const SELECT = {
  id: true,
  slug: true,
  title: true,
  location: true,
  employmentType: true,
  mandarinRequired: true,
  deadlineAt: true,
  postedAt: true,
  department: { select: { slug: true, nameEn: true, nameTet: true, namePt: true, nameId: true, iconKey: true } },
} satisfies Prisma.JobVacancySelect;

type Row = Prisma.JobVacancyGetPayload<{ select: typeof SELECT }>;

const open = (now: Date): Prisma.JobVacancyWhereInput => ({
  status: "OPEN",
  OR: [{ deadlineAt: null }, { deadlineAt: { gt: now } }],
});

function toCard(row: Row, locale: string): VacancyCard {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    location: row.location,
    employmentType: row.employmentType,
    mandarinRequired: row.mandarinRequired,
    deadlineAt: iso(row.deadlineAt),
    postedAt: iso(row.postedAt),
    departmentSlug: row.department.slug,
    departmentName: localize("name", row.department, locale) ?? row.department.nameEn,
  };
}

/** All open vacancies, grouped by department in the order of the 12 departments. */
export const listJobsByDepartment = cachedQuery("jobs", ["jobs"], async (locale: string): Promise<DepartmentGroup[]> => {
  const db = getDb();
  const [departments, vacancies] = await Promise.all([
    db.category.findMany({ where: { kind: "JOB_DEPARTMENT", isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.jobVacancy.findMany({ where: open(new Date()), select: SELECT, orderBy: [{ sortOrder: "asc" }, { title: "asc" }] }),
  ]);
  return departments
    .map((d) => ({
      slug: d.slug,
      name: localize("name", d, locale) ?? d.nameEn,
      iconKey: d.iconKey,
      vacancies: vacancies.filter((v) => v.department.slug === d.slug).map((v) => toCard(v, locale)),
    }))
    .filter((d) => d.vacancies.length > 0);
});

/** Every department, with or without open roles (for the Talent Pool select). */
export const listDepartments = cachedQuery("departments", ["jobs"], async (locale: string) => {
  const rows = await getDb().category.findMany({ where: { kind: "JOB_DEPARTMENT", isActive: true }, orderBy: { sortOrder: "asc" } });
  return rows.map((d) => ({ slug: d.slug, name: localize("name", d, locale) ?? d.nameEn }));
});

export const getJob = cachedQuery("job", ["jobs"], async (slug: string, locale: string): Promise<VacancyDetail | null> => {
  const row = await getDb().jobVacancy.findFirst({
    where: { slug, ...open(new Date()) },
    select: {
      ...SELECT,
      salaryMinUsd: true,
      salaryMaxUsd: true,
      descriptionEn: true,
      descriptionTet: true,
      requirementsEn: true,
      requirementsTet: true,
    },
  });
  if (!row) return null;

  const description = pickLocalized(locale, { En: row.descriptionEn, Tet: row.descriptionTet });
  const requirements = pickLocalized(locale, { En: row.requirementsEn, Tet: row.requirementsTet });
  return {
    ...toCard(row, locale),
    salaryMinUsd: row.salaryMinUsd ? Number(row.salaryMinUsd.toString()) : null,
    salaryMaxUsd: row.salaryMaxUsd ? Number(row.salaryMaxUsd.toString()) : null,
    descriptionHtml: description ? sanitizeRichText(description) : null,
    requirementsHtml: requirements ? sanitizeRichText(requirements) : null,
  };
});

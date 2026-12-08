import { ArrowLeft, Languages, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ApplyForm } from "@/components/forms/apply-form";
import { JsonLd } from "@/components/seo/json-ld";
import { Badge } from "@/components/ui/badge";
import { Container, Section } from "@/components/ui/layout";
import { Link } from "@/i18n/navigation";
import { getPageLocale } from "@/i18n/page-locale";
import { formatUsd } from "@/lib/format";
import { stripHtml } from "@/lib/sanitize";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { formatDay } from "@/lib/when";
import { getJob } from "@/server/public/careers";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const { slug } = await params;
  const job = await getJob(slug, locale);
  if (!job) return { title: "404" };
  return pageMetadata({
    locale,
    path: `/careers/${slug}`,
    title: `${job.title} — ${job.departmentName}`,
    description: job.descriptionHtml ? stripHtml(job.descriptionHtml) : job.title,
  });
}

const SCHEMA_EMPLOYMENT = { FULL_TIME: "FULL_TIME", PART_TIME: "PART_TIME", CONTRACT: "CONTRACTOR" } as const;

export default async function JobPage({ params }: Props) {
  const locale = await getPageLocale(params);
  const { slug } = await params;
  const job = await getJob(slug, locale);
  const now = new Date();
  // The cache may be minutes old: a vacancy whose deadline just passed must already 404.
  if (!job || (job.deadlineAt && new Date(job.deadlineAt) <= now)) notFound();

  const t = await getTranslations("Careers");
  const apply = await getTranslations("Apply");

  const salary =
    job.salaryMinUsd !== null && job.salaryMaxUsd !== null
      ? `${formatUsd(job.salaryMinUsd)} – ${formatUsd(job.salaryMaxUsd)}`
      : job.salaryMinUsd !== null
        ? formatUsd(job.salaryMinUsd)
        : job.salaryMaxUsd !== null
          ? formatUsd(job.salaryMaxUsd)
          : null;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "JobPosting",
          title: job.title,
          description: job.descriptionHtml ?? `<p>${job.title} — ${job.departmentName}</p>`,
          datePosted: job.postedAt ?? undefined,
          validThrough: job.deadlineAt ?? undefined,
          employmentType: SCHEMA_EMPLOYMENT[job.employmentType],
          directApply: true,
          url: absoluteUrl(`/${locale}/careers/${slug}`),
          hiringOrganization: { "@type": "Organization", name: "Dili Development Company Lda.", sameAs: "https://timorplaza.com" },
          jobLocation: {
            "@type": "Place",
            address: { "@type": "PostalAddress", addressLocality: job.location === "HERA" ? "Hera" : "Dili", addressCountry: "TL" },
          },
        }}
      />

      <Container className="py-8">
        <Link href="/careers#vacancies" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          {t("backToJobs")}
        </Link>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Badge tone="teal">{job.departmentName}</Badge>
          <Badge>
            <MapPin className="size-3" aria-hidden />
            {t(`locations.${job.location}`)}
          </Badge>
          <Badge>{t(`types.${job.employmentType}`)}</Badge>
          {job.mandarinRequired ? (
            <Badge tone="amber">
              <Languages className="size-3" aria-hidden />
              {t("mandarin")}
            </Badge>
          ) : null}
        </div>
        <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight text-balance sm:text-5xl">{job.title}</h1>
        <p className="mt-3 text-muted">
          {[job.postedAt ? t("posted", { date: formatDay(job.postedAt, locale) }) : null, job.deadlineAt ? t("deadline", { date: formatDay(job.deadlineAt, locale) }) : null, salary ? t("salary", { range: salary }) : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </Container>

      <Section className="pt-4">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_26rem]">
            <div className="max-w-2xl space-y-10">
              <section aria-labelledby="about-role">
                <h2 id="about-role" className="mb-3 text-xl font-bold tracking-tight">
                  {t("description")}
                </h2>
                {job.descriptionHtml ? (
                  <div className="rich-text" dangerouslySetInnerHTML={{ __html: job.descriptionHtml }} />
                ) : (
                  <p className="text-muted">{t("descriptionEmpty")}</p>
                )}
              </section>
              {job.requirementsHtml ? (
                <section aria-labelledby="reqs">
                  <h2 id="reqs" className="mb-3 text-xl font-bold tracking-tight">
                    {t("requirements")}
                  </h2>
                  <div className="rich-text" dangerouslySetInnerHTML={{ __html: job.requirementsHtml }} />
                </section>
              ) : null}
            </div>

            <aside id="apply" className="h-fit scroll-mt-24 rounded-card border border-line bg-surface p-6 lg:sticky lg:top-24">
              <h2 className="mb-5 text-xl font-bold tracking-tight">{apply("title", { role: job.title })}</h2>
              <ApplyForm vacancySlug={job.slug} />
            </aside>
          </div>
        </Container>
      </Section>
    </>
  );
}

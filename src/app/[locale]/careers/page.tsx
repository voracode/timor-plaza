import { Briefcase, Mail } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { VacancyCard } from "@/components/careers/vacancy-card";
import { Chip, ChipGroup } from "@/components/directory/filter-chips";
import { ApplyForm } from "@/components/forms/apply-form";
import { VideoEmbed } from "@/components/media/video-embed";
import { Container, EmptyState, PageHero, Section, SectionHeading } from "@/components/ui/layout";
import { getPageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/lib/seo";
import { listDepartments, listJobsByDepartment } from "@/server/public/careers";
import { getPublicSettings } from "@/server/public/settings";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const t = await getTranslations({ locale, namespace: "Careers" });
  return pageMetadata({ locale, path: "/careers", title: t("title"), description: t("intro"), noindex: Boolean((await searchParams).department) });
}

export default async function CareersPage({ params, searchParams }: Props) {
  const locale = await getPageLocale(params);
  const raw = (await searchParams).department;
  const t = await getTranslations("Careers");
  const common = await getTranslations("Common");

  const [groups, departments, settings] = await Promise.all([listJobsByDepartment(locale), listDepartments(locale), getPublicSettings()]);

  const requested = Array.isArray(raw) ? raw[0] : raw;
  const active = groups.find((g) => g.slug === requested)?.slug ?? "";
  const visible = active ? groups.filter((g) => g.slug === active) : groups;
  const total = groups.reduce((n, g) => n + g.vacancies.length, 0);
  const hrEmail = settings.contact.hrEmail;

  return (
    <>
      <PageHero photo="hotel" eyebrow="Timor Plaza" title={t("title")} description={t("intro")} />

      <Section>
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{t("workingTitle")}</h2>
              <p className="mt-4 text-lg text-muted text-pretty">{t("workingBody")}</p>
              <a href={`mailto:${hrEmail}`} className="mt-6 inline-flex items-center gap-2 font-semibold text-ocean-ink underline underline-offset-4">
                <Mail className="size-4" aria-hidden />
                {t("hrContact", { email: hrEmail })}
              </a>
            </div>
            <VideoEmbed videoId={settings.videos.careersYoutubeId} title={t("videoTitle")} playLabel={t("playVideo")} watchLabel={t("watchOnYoutube")} />
          </div>
        </Container>
      </Section>

      <Section tone="alt" id="vacancies" className="scroll-mt-20">
        <Container>
          <SectionHeading as="h2" title={t("openRoles")} description={total ? t("roleCount", { count: total }) : undefined} />

          {groups.length > 1 ? (
            <div className="mb-8">
              <ChipGroup label={t("allDepartments")}>
                <Chip href="/careers#vacancies" active={!active}>
                  {common("all")}
                </Chip>
                {groups.map((g) => (
                  <Chip key={g.slug} href={`/careers?department=${g.slug}#vacancies`} active={active === g.slug} count={g.vacancies.length}>
                    {g.name}
                  </Chip>
                ))}
              </ChipGroup>
            </div>
          ) : null}

          {visible.length ? (
            <div className="space-y-10">
              {visible.map((group) => (
                <section key={group.slug} aria-labelledby={`dept-${group.slug}`}>
                  <h3 id={`dept-${group.slug}`} className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">
                    {group.name}
                  </h3>
                  <ul className="grid gap-3 lg:grid-cols-2">
                    {group.vacancies.map((v) => (
                      <li key={v.id}>
                        <VacancyCard vacancy={v} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Briefcase className="size-6" aria-hidden />} title={t("noRoles")} body={t("noRolesBody")} />
          )}
        </Container>
      </Section>

      <Section id="talent-pool" className="scroll-mt-20">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
            <SectionHeading as="h2" title={t("talentTitle")} description={t("talentBody")} className="lg:mb-0" />
            <div className="rounded-card border border-line bg-surface p-6 sm:p-8">
              <ApplyForm departments={departments} />
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}

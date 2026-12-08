import { ArrowRight, Briefcase, Building2, Mail, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { VacancyRow } from "@/components/careers/vacancy-row";
import { ApplyForm } from "@/components/forms/apply-form";
import { VideoEmbed } from "@/components/media/video-embed";
import { buttonVariants } from "@/components/ui/button";
import { Container, EmptyState, PageHero, Section, SectionHeading } from "@/components/ui/layout";
import { PHOTOS } from "@/config/photos";
import { Link } from "@/i18n/navigation";
import { getPageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { listDepartments, listJobsByDepartment } from "@/server/public/careers";
import { getPublicSettings } from "@/server/public/settings";

export const dynamic = "force-dynamic";

/** One logo-mark colour per department, stable across filtering. */
const DEPT_COLORS = ["bg-mark-red", "bg-mark-orange", "bg-mark-yellow", "bg-mark-green", "bg-mark-lime", "bg-mark-blue"] as const;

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
  const locations = [...new Set(groups.flatMap((g) => g.vacancies.map((v) => v.location)))];

  const navLink = (isActive: boolean) =>
    cn(
      "flex items-center gap-2.5 rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors lg:rounded-xl lg:border-transparent lg:whitespace-normal",
      isActive ? "border-foreground bg-foreground text-background" : "border-line bg-surface hover:bg-surface lg:bg-transparent lg:hover:bg-surface",
    );

  return (
    <>
      <PageHero photo="hotel" eyebrow="Timor Plaza" title={t("title")} description={t("intro")}>
        <div className="flex flex-wrap items-center gap-3">
          <a href="#vacancies" className={buttonVariants({ variant: "hero", size: "lg" })}>
            {t("browseRoles")}
            <ArrowRight className="size-4" aria-hidden />
          </a>
          <a href="#talent-pool" className={buttonVariants({ variant: "glass", size: "lg" })}>
            {t("joinPool")}
          </a>
        </div>
        {total ? (
          <ul className="mt-7 flex flex-wrap gap-2.5 text-sm font-semibold">
            <li className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 backdrop-blur">
              <Briefcase className="size-4 text-amber" aria-hidden />
              {t("roleCount", { count: total })}
            </li>
            <li className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 backdrop-blur">
              <Building2 className="size-4 text-amber" aria-hidden />
              {t("departmentCount", { count: groups.length })}
            </li>
            <li className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 backdrop-blur">
              <MapPin className="size-4 text-amber" aria-hidden />
              {locations.map((l) => t(`locations.${l}`)).join(" · ")}
            </li>
          </ul>
        ) : null}
      </PageHero>

      <Section className="py-16 sm:py-24">
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="reveal">
              <SectionHeading eyebrow={t("workingEyebrow")} title={t("workingTitle")} className="mb-5" />
              <p className="text-lg text-muted text-pretty">{t("workingBody")}</p>
              <a href={`mailto:${hrEmail}`} className="mt-7 inline-flex items-center gap-2 font-semibold text-ocean-ink underline underline-offset-4">
                <Mail className="size-4" aria-hidden />
                {t("hrContact", { email: hrEmail })}
              </a>
            </div>
            <div className="reveal relative isolate">
              <div className="absolute inset-0 -z-10 translate-x-3 translate-y-3 rounded-3xl bg-gradient-to-br from-mark-orange to-mark-red sm:translate-x-4 sm:translate-y-4" aria-hidden />
              <VideoEmbed videoId={settings.videos.careersYoutubeId} title={t("videoTitle")} playLabel={t("playVideo")} watchLabel={t("watchOnYoutube")} />
            </div>
          </div>
        </Container>
      </Section>

      <Section tone="alt" id="vacancies" className="scroll-mt-20 py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[17rem_1fr] lg:gap-14">
            {/* department filter: pills on mobile, a sticky list beside the roles on desktop */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <SectionHeading as="h2" title={t("openRoles")} description={total ? t("roleCount", { count: total }) : undefined} className="mb-6" />
              {groups.length > 1 ? (
                <nav aria-label={t("allDepartments")}>
                  <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
                    <li>
                      <Link href="/careers#vacancies" scroll={false} aria-current={!active ? "true" : undefined} className={navLink(!active)}>
                        <span className="flex-1">{common("all")}</span>
                        <span className="text-xs opacity-70">{total}</span>
                      </Link>
                    </li>
                    {groups.map((g, i) => (
                      <li key={g.slug}>
                        <Link href={`/careers?department=${g.slug}#vacancies`} scroll={false} aria-current={active === g.slug ? "true" : undefined} className={navLink(active === g.slug)}>
                          <span className={cn("size-2.5 shrink-0", DEPT_COLORS[i % DEPT_COLORS.length])} aria-hidden />
                          <span className="flex-1">{g.name}</span>
                          <span className="text-xs opacity-70">{g.vacancies.length}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ) : null}
            </aside>

            {visible.length ? (
              <div className="space-y-8">
                {visible.map((group) => {
                  const color = DEPT_COLORS[groups.findIndex((g) => g.slug === group.slug) % DEPT_COLORS.length];
                  return (
                    <section key={group.slug} aria-labelledby={`dept-${group.slug}`} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm">
                      <header className="flex items-center gap-4 border-b border-line px-5 py-5 sm:px-7">
                        <span className={cn("size-4 shrink-0", color)} aria-hidden />
                        <h3 id={`dept-${group.slug}`} className="flex-1 font-display text-xl font-bold tracking-tight text-balance sm:text-2xl">
                          {group.name}
                        </h3>
                        <span className="rounded-full bg-line/70 px-3 py-1 text-xs font-bold whitespace-nowrap text-muted">{t("rolesInDepartment", { count: group.vacancies.length })}</span>
                      </header>
                      <ul className="divide-y divide-line">
                        {group.vacancies.map((v) => (
                          <li key={v.id}>
                            <VacancyRow vacancy={v} />
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon={<Briefcase className="size-6" aria-hidden />} title={t("noRoles")} body={t("noRolesBody")} />
            )}
          </div>
        </Container>
      </Section>

      {/* talent pool: photo band with the form on a clean card */}
      <section id="talent-pool" className="relative isolate -mb-16 scroll-mt-20 overflow-hidden bg-slate-deep text-white">
        <Image src={PHOTOS.market.src} alt="" fill sizes="100vw" quality={70} className="-z-20 object-cover" style={{ objectPosition: PHOTOS.market.position }} />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-deep via-slate-deep/90 to-slate-deep/70" aria-hidden />
        <Container className="grid gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_1.4fr] lg:items-center lg:gap-16">
          <div className="reveal">
            <h2 className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl">{t("talentTitle")}</h2>
            <p className="mt-5 max-w-md text-lg text-slate-200">{t("talentBody")}</p>
            <a href={`mailto:${hrEmail}`} className="mt-7 inline-flex items-center gap-2 font-semibold text-white underline underline-offset-4">
              <Mail className="size-4" aria-hidden />
              {hrEmail}
            </a>
          </div>
          <div className="reveal rounded-3xl bg-surface p-6 text-foreground shadow-2xl sm:p-8">
            <ApplyForm departments={departments} />
          </div>
        </Container>
      </section>
    </>
  );
}

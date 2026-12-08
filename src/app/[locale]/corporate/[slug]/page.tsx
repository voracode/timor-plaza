import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TenantDetailView } from "@/components/directory/tenant-detail-view";
import { getPageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/lib/seo";
import { getTenantDetail } from "@/server/public/tenants";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getPageLocale(params);
  const { slug } = await params;
  const tenant = await getTenantDetail(slug, "corporate", locale);
  if (!tenant) return { title: "404" };
  return pageMetadata({
    locale,
    path: `/corporate/${slug}`,
    title: tenant.name,
    description: tenant.description ?? tenant.category?.name,
    image: tenant.logoUrl,
  });
}

export default async function CorporateDetailPage({ params }: Props) {
  const locale = await getPageLocale(params);
  const { slug } = await params;
  const tenant = await getTenantDetail(slug, "corporate", locale);
  if (!tenant) notFound();

  return <TenantDetailView tenant={tenant} scope="corporate" locale={locale} path={`/corporate/${slug}`} />;
}

import { getTranslations } from "next-intl/server";
import { LogoMark } from "@/components/brand/logo-mark";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("NotFound");

  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-xl flex-col items-start justify-center gap-4 px-6 py-16">
      <LogoMark className="size-12" />
      <p className="text-sm font-semibold text-crimson-ink">404</p>
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-muted">{t("body")}</p>
      <Link href="/" className="font-semibold text-ocean-ink underline">
        {t("backHome")}
      </Link>
    </div>
  );
}

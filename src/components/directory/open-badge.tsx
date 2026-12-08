"use client";

import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { formatDiliTime, getOpenStatus, type OpeningHours } from "@/lib/format";
import { useMinuteNow } from "@/hooks/use-minute-now";

/**
 * Live "Open now / Closed" in Asia/Dili. Renders nothing when the opening
 * hours are not known (no guessing), and nothing until the browser has the time.
 */
export function OpenBadge({ hours, withTime = false }: { hours: OpeningHours | null; withTime?: boolean }) {
  const t = useTranslations("Common");
  const locale = useLocale();
  const now = useMinuteNow();
  if (!hours || !now) return null;

  const status = getOpenStatus(hours, now);
  if (status.state === "unknown") return null;

  if (status.state === "open") {
    return (
      <Badge tone="emerald">
        <span className="size-1.5 rounded-full bg-emerald" aria-hidden />
        {t("openNow")}
        {withTime ? <span className="font-normal"> · {t("closesAt", { time: formatDiliTime(status.closesAt, locale) })}</span> : null}
      </Badge>
    );
  }
  return (
    <Badge tone="neutral">
      {t("closed")}
      {withTime && status.opensAt ? <span className="font-normal"> · {t("opensAt", { time: formatDiliTime(status.opensAt, locale) })}</span> : null}
    </Badge>
  );
}

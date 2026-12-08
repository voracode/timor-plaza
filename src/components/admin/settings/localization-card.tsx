import { Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/admin/ui";

function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Read-only: languages, time zone and currency are fixed by the application, not by a setting. */
export function LocalizationCard({ defaultLocale, locales, timeZone, currency }: { defaultLocale: string; locales: readonly string[]; timeZone: string; currency: string }) {
  return (
    <Card className="scroll-mt-24" id="localization">
      <CardHeader
        title="Languages, time zone & currency"
        description="Fixed by the application. Shown here for reference."
        actions={
          <Badge tone="neutral">
            <Lock className="size-3" aria-hidden />
            Read-only
          </Badge>
        }
      />
      <CardBody>
        <dl className="grid gap-5 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Time zone</dt>
            <dd className="mt-1 font-semibold">{timeZone} (UTC+9)</dd>
            <dd className="mt-0.5 text-xs text-muted">All hours, schedules, deadlines and the audit log.</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Currency</dt>
            <dd className="mt-1 font-semibold">{currency}</dd>
            <dd className="mt-0.5 text-xs text-muted">All prices and leasing rates.</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Default language</dt>
            <dd className="mt-1 font-semibold">{languageName(defaultLocale)}</dd>
          </div>
        </dl>
        <p className="mt-5 text-xs font-semibold tracking-wide text-muted uppercase">Public site languages ({locales.length})</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {locales.map((code) => (
            <li key={code}>
              <Badge tone={code === defaultLocale ? "ocean" : "neutral"}>
                {languageName(code)} <span className="font-mono opacity-70">{code}</span>
              </Badge>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}

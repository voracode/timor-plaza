"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Honeypot, Input, Select, Textarea } from "@/components/ui/field";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = /\.(pdf|docx)$/i;

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "success" }
  | { kind: "error"; message: "generic" | "fields" | "fileType" | "fileSize" | "duplicate" | "rateLimited" | "closed" | "consent"; fields: string[] };

/**
 * Job application / talent-pool form. Uploads the résumé as multipart to
 * POST /api/careers/apply (not a Server Action: large bodies must not be
 * buffered by the proxy layer). The file is checked here for fast feedback, and
 * again — by content, not by name — on the server.
 */
export function ApplyForm({
  vacancySlug,
  departments,
}: {
  /** Omit for the general Talent Pool. */
  vacancySlug?: string;
  /** Talent Pool only: lets people pick a preferred department. */
  departments?: { slug: string; name: string }[];
}) {
  const t = useTranslations("Apply");
  const locale = useLocale();
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const id = (name: string) => `${uid}-${name}`;
  const bad = (name: string) => status.kind === "error" && status.fields.includes(name);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    const file = data.get("resume");
    if (!(file instanceof File) || file.size === 0) return setStatus({ kind: "error", message: "fields", fields: ["resume"] });
    if (!ALLOWED.test(file.name)) return setStatus({ kind: "error", message: "fileType", fields: ["resume"] });
    if (file.size > MAX_BYTES) return setStatus({ kind: "error", message: "fileSize", fields: ["resume"] });
    if (data.get("consent") !== "on") return setStatus({ kind: "error", message: "consent", fields: ["consent"] });

    data.set("locale", locale);
    if (vacancySlug) data.set("vacancySlug", vacancySlug);

    setStatus({ kind: "sending" });
    try {
      const res = await fetch("/api/careers/apply", { method: "POST", body: data });
      if (res.status === 201) {
        form.reset();
        return setStatus({ kind: "success" });
      }
      const body = (await res.json().catch(() => null)) as { error?: { fields?: Record<string, string[]> } } | null;
      const fields = Object.keys(body?.error?.fields ?? {});
      const message =
        res.status === 409 ? "duplicate"
        : res.status === 413 ? "fileSize"
        : res.status === 415 ? "fileType"
        : res.status === 429 ? "rateLimited"
        : res.status === 404 ? "closed"
        : res.status === 422 ? "fields"
        : "generic";
      setStatus({ kind: "error", message, fields });
    } catch {
      setStatus({ kind: "error", message: "generic", fields: [] });
    }
  }

  const sending = status.kind === "sending";

  return (
    <form ref={formRef} onSubmit={onSubmit} className="relative grid gap-5 sm:grid-cols-2" noValidate>
      <Honeypot />

      <Field id={id("fullName")} label={t("fullName")} required>
        <Input id={id("fullName")} name="fullName" autoComplete="name" required maxLength={120} aria-invalid={bad("fullName")} />
      </Field>
      <Field id={id("email")} label={t("email")} required>
        <Input id={id("email")} name="email" type="email" inputMode="email" autoComplete="email" required aria-invalid={bad("email")} />
      </Field>
      <Field id={id("phone")} label={t("phone")} required>
        <Input id={id("phone")} name="phone" type="tel" inputMode="tel" autoComplete="tel" required aria-invalid={bad("phone")} />
      </Field>

      {!vacancySlug && departments?.length ? (
        <Field id={id("departmentInterest")} label={t("department")}>
          <Select id={id("departmentInterest")} name="departmentInterest" defaultValue="">
            <option value="">{t("anyDepartment")}</option>
            {departments.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <div className="hidden sm:block" />
      )}

      <Field id={id("resume")} label={t("resume")} hint={t("resumeHint")} required className="sm:col-span-2">
        <Input
          id={id("resume")}
          name="resume"
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          required
          aria-invalid={bad("resume")}
          aria-describedby={`${id("resume")}-hint`}
          className="file:mr-4 file:rounded-full file:border-0 file:bg-line file:px-4 file:py-1.5 file:font-semibold"
        />
      </Field>

      <Field id={id("coverLetter")} label={t("coverLetter")} hint={t("coverHint")} className="sm:col-span-2">
        <Textarea id={id("coverLetter")} name="coverLetter" maxLength={5000} />
      </Field>

      <div className="sm:col-span-2">
        <label htmlFor={id("consent")} className="flex items-start gap-3 text-sm">
          <input id={id("consent")} name="consent" type="checkbox" required aria-invalid={bad("consent")} className="mt-1 size-4 shrink-0 accent-[var(--color-teal)]" />
          <span>{t("consent")}</span>
        </label>
      </div>

      <div className="flex flex-col gap-3 sm:col-span-2">
        {status.kind === "success" ? <FormMessage kind="success">{t("success")}</FormMessage> : null}
        {status.kind === "error" ? <FormMessage kind="error">{t(`errors.${status.message}`)}</FormMessage> : null}
        <Button type="submit" size="lg" disabled={sending} className="self-start">
          {sending ? t("sending") : t("submit")}
        </Button>
      </div>
    </form>
  );
}

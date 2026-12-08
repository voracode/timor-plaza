"use client";

import { Loader2, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { DiliDateTimeInput, diliInputToIso, isoToDiliInput } from "@/components/admin/dili-datetime";
import { useConfirm, useToast } from "@/components/admin/providers";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { FormActions, FormSection } from "@/components/admin/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FormMessage, Input, Select } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { isRichTextEmpty, parseMoneyInput } from "./pipeline";

export interface DepartmentOption {
  id: string;
  name: string;
}

export interface VacancyDraft {
  title: string;
  slug: string;
  departmentId: string;
  location: "DILI" | "HERA";
  employmentType: "FULL_TIME" | "PART_TIME" | "CONTRACT";
  status: "DRAFT" | "OPEN" | "CLOSED";
  /** ISO instant, or "" for none. */
  deadlineAt: string;
  salaryMinUsd: string;
  salaryMaxUsd: string;
  mandarinRequired: boolean;
  sortOrder: string;
  descriptionEn: string;
  descriptionTet: string;
  requirementsEn: string;
  requirementsTet: string;
}

export const EMPTY_VACANCY: VacancyDraft = {
  title: "",
  slug: "",
  departmentId: "",
  location: "DILI",
  employmentType: "FULL_TIME",
  status: "DRAFT",
  deadlineAt: "",
  salaryMinUsd: "",
  salaryMaxUsd: "",
  mandarinRequired: false,
  sortOrder: "0",
  descriptionEn: "",
  descriptionTet: "",
  requirementsEn: "",
  requirementsTet: "",
};

type LangKey = "En" | "Tet";
const LANGS: { key: LangKey; label: string }[] = [
  { key: "En", label: "English" },
  { key: "Tet", label: "Tetun" },
];
const FIELD_KEYS = {
  En: { description: "descriptionEn", requirements: "requirementsEn" },
  Tet: { description: "descriptionTet", requirements: "requirementsTet" },
} as const satisfies Record<LangKey, { description: keyof VacancyDraft; requirements: keyof VacancyDraft }>;

function Switch({ id, checked, onChange, label, hint, disabled }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label htmlFor={id} className={cn("flex items-start gap-3", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
      <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-muted/40 transition-colors peer-checked:bg-emerald peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ocean after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

/** Rich text in the editor, or the (server-sanitised) rendering when the role cannot edit. */
function RichField({ id, label, value, onChange, readOnly, invalid }: { id: string; label: string; value: string; onChange: (html: string) => void; readOnly: boolean; invalid?: boolean }) {
  if (readOnly) {
    return (
      <div>
        <h3 className="mb-1.5 text-sm font-medium">{label}</h3>
        {isRichTextEmpty(value) ? <p className="text-sm text-muted">Not provided.</p> : <div className="rich-text rounded-xl border border-line bg-background p-4 text-sm" dangerouslySetInnerHTML={{ __html: value }} />}
      </div>
    );
  }
  return <RichTextEditor id={id} label={label} value={value} onChange={onChange} invalid={invalid} minHeight="12rem" />;
}

export function VacancyForm({
  vacancyId,
  initial,
  departments,
  canEdit,
  canDelete,
  applicationCount = 0,
  canViewApplicants = false,
}: {
  /** Present when editing. */
  vacancyId?: string;
  initial: VacancyDraft;
  departments: DepartmentOption[];
  canEdit: boolean;
  canDelete: boolean;
  applicationCount?: number;
  canViewApplicants?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const editing = vacancyId !== undefined;

  const [draft, setDraft] = useState<VacancyDraft>(initial);
  const [lang, setLang] = useState<LangKey>("En");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const set = <K extends keyof VacancyDraft>(key: K, value: VacancyDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const err = (name: string) => errors[name] ?? null;

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!draft.title.trim()) e.title = "Enter a title";
    if (!draft.departmentId) e.departmentId = "Pick a department";
    if (draft.slug.trim() && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug.trim())) e.slug = "Use lowercase letters, numbers and hyphens";
    const min = parseMoneyInput(draft.salaryMinUsd);
    const max = parseMoneyInput(draft.salaryMaxUsd);
    if (Number.isNaN(min)) e.salaryMinUsd = "Enter a USD amount like 450 or 450.50";
    if (Number.isNaN(max)) e.salaryMaxUsd = "Enter a USD amount like 450 or 450.50";
    if (min !== null && max !== null && !Number.isNaN(min) && !Number.isNaN(max) && max < min) e.salaryMaxUsd = "Must not be lower than the minimum";
    if (!/^\d+$/.test(draft.sortOrder.trim())) e.sortOrder = "Whole number, 0 or more";
    return e;
  }

  function body() {
    const rich = (html: string) => (isRichTextEmpty(html) ? null : html);
    return {
      title: draft.title.trim(),
      ...(draft.slug.trim() ? { slug: draft.slug.trim() } : {}),
      departmentId: draft.departmentId,
      location: draft.location,
      employmentType: draft.employmentType,
      status: draft.status,
      deadlineAt: draft.deadlineAt || null,
      salaryMinUsd: parseMoneyInput(draft.salaryMinUsd),
      salaryMaxUsd: parseMoneyInput(draft.salaryMaxUsd),
      mandarinRequired: draft.mandarinRequired,
      sortOrder: Number(draft.sortOrder),
      descriptionEn: rich(draft.descriptionEn),
      descriptionTet: rich(draft.descriptionTet),
      requirementsEn: rich(draft.requirementsEn),
      requirementsTet: rich(draft.requirementsTet),
    };
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canEdit || saving) return;
    const clientErrors = validate();
    setErrors(clientErrors);
    setFormError(null);
    if (Object.keys(clientErrors).length) {
      setFormError("Please fix the highlighted fields.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await adminFetch(`/api/admin/vacancies/${vacancyId}`, { method: "PATCH", body: body() });
        toast.success("Vacancy saved");
        router.refresh();
      } else {
        const created = await adminFetch<{ id: string }>("/api/admin/vacancies", { method: "POST", body: body() });
        toast.success("Vacancy created");
        router.push(`/admin/careers/${created.id}`);
      }
    } catch (error) {
      if (error instanceof AdminApiError && Object.keys(error.fields).length) {
        setErrors(Object.fromEntries(Object.entries(error.fields).map(([k, v]) => [k, v[0] ?? "Invalid"])));
      }
      setFormError(errorMessage(error));
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!editing || !canDelete) return;
    const ok = await confirm({
      title: "Delete this vacancy?",
      description: `"${initial.title}" will be removed permanently. This cannot be undone.`,
      confirmLabel: "Delete vacancy",
      danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await adminFetch(`/api/admin/vacancies/${vacancyId}`, { method: "DELETE" });
      toast.success("Vacancy deleted");
      router.push("/admin/careers");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
      setDeleting(false);
    }
  }

  const readOnly = !canEdit;
  const deleteBlocked = applicationCount > 0;
  const hasLang = (k: LangKey) => !isRichTextEmpty(draft[FIELD_KEYS[k].description]) || !isRichTextEmpty(draft[FIELD_KEYS[k].requirements]);

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={saving}>
      {readOnly ? <p className="mb-6 rounded-xl border border-line bg-background px-4 py-3 text-sm text-muted">Read-only: your role can view this vacancy but not change it.</p> : null}
      {formError ? <div className="mb-6"><FormMessage kind="error">{formError}</FormMessage></div> : null}

      <fieldset disabled={readOnly || saving} className="min-w-0 disabled:opacity-100">
        <legend className="sr-only">Vacancy details</legend>

        <FormSection title="Role" description="What the position is and where it is based.">
          <Field id="v-title" label="Job title" required error={err("title")} className="sm:col-span-2">
            <Input id="v-title" value={draft.title} onChange={(e) => set("title", e.target.value)} maxLength={160} aria-invalid={!!err("title")} aria-describedby={err("title") ? "v-title-error" : undefined} autoComplete="off" />
          </Field>
          <Field id="v-slug" label="URL slug" error={err("slug")} hint={editing ? "Changing the slug changes the public link." : "Leave blank to generate it from the title."}>
            <Input id="v-slug" value={draft.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} maxLength={120} aria-invalid={!!err("slug")} aria-describedby={err("slug") ? "v-slug-error" : "v-slug-hint"} autoComplete="off" spellCheck={false} />
          </Field>
          <Field id="v-department" label="Department" required error={err("departmentId")}>
            <Select id="v-department" value={draft.departmentId} onChange={(e) => set("departmentId", e.target.value)} aria-invalid={!!err("departmentId")}>
              <option value="">Select a department…</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="v-location" label="Location" error={err("location")}>
            <Select id="v-location" value={draft.location} onChange={(e) => set("location", e.target.value === "HERA" ? "HERA" : "DILI")}>
              <option value="DILI">Dili</option>
              <option value="HERA">Hera</option>
            </Select>
          </Field>
          <Field id="v-type" label="Employment type" error={err("employmentType")}>
            <Select
              id="v-type"
              value={draft.employmentType}
              onChange={(e) => set("employmentType", e.target.value === "PART_TIME" ? "PART_TIME" : e.target.value === "CONTRACT" ? "CONTRACT" : "FULL_TIME")}
            >
              <option value="FULL_TIME">Full time</option>
              <option value="PART_TIME">Part time</option>
              <option value="CONTRACT">Contract</option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Switch id="v-mandarin" checked={draft.mandarinRequired} onChange={(v) => set("mandarinRequired", v)} label="Mandarin required" hint="Flags the vacancy for applicants and in the applicant pipeline." disabled={readOnly || saving} />
          </div>
        </FormSection>

        <FormSection title="Publishing" description="Only Open vacancies whose deadline has not passed appear on the careers page.">
          <Field id="v-status" label="Status" error={err("status")}>
            <Select id="v-status" value={draft.status} onChange={(e) => set("status", e.target.value === "OPEN" ? "OPEN" : e.target.value === "CLOSED" ? "CLOSED" : "DRAFT")}>
              <option value="DRAFT">Draft (hidden)</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
            </Select>
          </Field>
          <Field id="v-deadline" label="Application deadline" error={err("deadlineAt")}>
            <DiliDateTimeInput id="v-deadline" value={isoToDiliInput(draft.deadlineAt)} onChange={(v) => set("deadlineAt", diliInputToIso(v) ?? "")} invalid={!!err("deadlineAt")} />
          </Field>
          <Field id="v-order" label="Display order" error={err("sortOrder")} hint="Lower numbers are listed first.">
            <Input id="v-order" inputMode="numeric" value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} aria-invalid={!!err("sortOrder")} />
          </Field>
        </FormSection>

        <FormSection title="Salary (optional)" description="Monthly range in US dollars. Leave both blank to hide it.">
          <Field id="v-salary-min" label="Minimum (USD)" error={err("salaryMinUsd")}>
            <Input id="v-salary-min" inputMode="decimal" value={draft.salaryMinUsd} onChange={(e) => set("salaryMinUsd", e.target.value)} placeholder="e.g. 450" aria-invalid={!!err("salaryMinUsd")} />
          </Field>
          <Field id="v-salary-max" label="Maximum (USD)" error={err("salaryMaxUsd")}>
            <Input id="v-salary-max" inputMode="decimal" value={draft.salaryMaxUsd} onChange={(e) => set("salaryMaxUsd", e.target.value)} placeholder="e.g. 700" aria-invalid={!!err("salaryMaxUsd")} />
          </Field>
        </FormSection>

        <FormSection title="Description & requirements" description="English is shown to everyone; the Tetun text is optional.">
          {readOnly ? null : (
            <div className="sm:col-span-2" role="tablist" aria-label="Language">
              <div className="inline-flex gap-1 rounded-full border border-line bg-background p-1">
                {LANGS.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    role="tab"
                    id={`v-lang-${l.key}`}
                    aria-selected={lang === l.key}
                    aria-controls="v-lang-panel"
                    onClick={() => setLang(l.key)}
                    className={cn("inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors", lang === l.key ? "bg-foreground text-background" : "text-muted hover:text-foreground")}
                  >
                    {l.label}
                    {hasLang(l.key) ? <span role="img" aria-label="has content" className="size-1.5 rounded-full bg-emerald" /> : null}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div id="v-lang-panel" role={readOnly ? undefined : "tabpanel"} aria-labelledby={readOnly ? undefined : `v-lang-${lang}`} className="grid gap-6 sm:col-span-2">
            {(readOnly ? LANGS : LANGS.filter((l) => l.key === lang)).map((l) => {
              const keys = FIELD_KEYS[l.key];
              return (
                <div key={l.key} className="grid gap-6">
                  <RichBlock error={err(keys.description)}>
                    <RichField id={`v-desc-${l.key}`} label={`Description (${l.label})`} value={draft[keys.description]} onChange={(h) => set(keys.description, h)} readOnly={readOnly} invalid={!!err(keys.description)} />
                  </RichBlock>
                  <RichBlock error={err(keys.requirements)}>
                    <RichField id={`v-req-${l.key}`} label={`Requirements (${l.label})`} value={draft[keys.requirements]} onChange={(h) => set(keys.requirements, h)} readOnly={readOnly} invalid={!!err(keys.requirements)} />
                  </RichBlock>
                </div>
              );
            })}
          </div>
        </FormSection>
      </fieldset>

      <FormActions>
        {editing && canViewApplicants ? (
          <Link href={`/admin/careers/applicants?vacancyId=${vacancyId}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mr-auto")}>
            <Users className="size-4" aria-hidden />
            Applicants ({applicationCount})
          </Link>
        ) : null}
        {editing && canDelete ? (
          <Button type="button" variant="outline" size="sm" onClick={onDelete} disabled={deleting || saving || deleteBlocked} title={deleteBlocked ? "This vacancy has applications. Close it instead of deleting it." : undefined} className="text-crimson-ink">
            {deleting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
            Delete
          </Button>
        ) : null}
        <Link href="/admin/careers" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          {readOnly ? "Back to vacancies" : "Cancel"}
        </Link>
        {canEdit ? (
          <Button type="submit" size="sm" disabled={saving || deleting}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {saving ? "Saving…" : editing ? "Save changes" : "Create vacancy"}
          </Button>
        ) : null}
      </FormActions>
      {editing && canDelete && deleteBlocked ? <p className="mt-2 text-right text-xs text-muted">A vacancy with applications cannot be deleted. Set its status to Closed instead.</p> : null}
    </form>
  );
}

function RichBlock({ error, children }: { error: string | null; children: ReactNode }) {
  return (
    <div>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs font-medium text-crimson-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}

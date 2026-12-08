"use client";

import { CalendarClock, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { DiliDateTimeInput, diliInputToIso, isoToDiliInput } from "@/components/admin/dili-datetime";
import { ImageUpload } from "@/components/admin/image-upload";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { RichTextEditor } from "@/components/admin/rich-text-editor";
import { Card, CardBody, FormActions, FormSection, StatusBadge, humanize } from "@/components/admin/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { describeRecurrence } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RecurrenceBuilder } from "./recurrence-builder";
import { draftToRecurrence, recurrenceDraftError, recurrenceFromJson, scheduleSummary, type RecurrenceDraft } from "./schedule";
import { TenantPicker, type TenantOption } from "./tenant-picker";
import { EVENT_TYPES, PUBLISH_STATUSES, TYPE_LABELS, type CategoryOption, type EventFormData, type EventType, type PublishStatus } from "./types";

type Lang = "En" | "Tet" | "Pt" | "Id";
const LANGS: { code: Lang; label: string }[] = [
  { code: "En", label: "English" },
  { code: "Tet", label: "Tetun" },
  { code: "Pt", label: "Portuguese" },
  { code: "Id", label: "Indonesian" },
];

type ScheduleMode = "once" | "weekly";

interface FormState {
  type: EventType;
  status: PublishStatus;
  titleEn: string;
  titleTet: string;
  titlePt: string;
  titleId: string;
  summaryEn: string;
  summaryTet: string;
  summaryPt: string;
  summaryId: string;
  contentEn: string;
  contentTet: string;
  contentPt: string;
  contentId: string;
  posterUrl: string | null;
  bannerUrl: string | null;
  categoryId: string;
  tenant: TenantOption | null;
  locationText: string;
  minSpendUsd: string;
  isFeatured: boolean;
  mode: ScheduleMode;
  /** Dili wall-clock "YYYY-MM-DDTHH:mm" */
  startsAt: string;
  expiresAt: string;
  recurrence: RecurrenceDraft;
  /** Custom human text; empty = generated from the recurrence ("Every Saturday 17:00-22:00"). */
  recurrenceText: string;
}

function initialState(event?: EventFormData): FormState {
  if (!event) {
    return {
      type: "EVENT",
      status: "DRAFT",
      titleEn: "",
      titleTet: "",
      titlePt: "",
      titleId: "",
      summaryEn: "",
      summaryTet: "",
      summaryPt: "",
      summaryId: "",
      contentEn: "",
      contentTet: "",
      contentPt: "",
      contentId: "",
      posterUrl: null,
      bannerUrl: null,
      categoryId: "",
      tenant: null,
      locationText: "",
      minSpendUsd: "",
      isFeatured: false,
      mode: "once",
      startsAt: "",
      expiresAt: "",
      recurrence: { days: [], start: "17:00", end: "" },
      recurrenceText: "",
    };
  }
  const recurrence = recurrenceFromJson(event.recurrenceJson);
  const generated = draftToRecurrence(recurrence);
  const customText = event.recurrenceRule && generated && event.recurrenceRule !== describeRecurrence(generated) ? event.recurrenceRule : "";
  return {
    type: event.type,
    status: event.status,
    titleEn: event.titleEn,
    titleTet: event.titleTet,
    titlePt: event.titlePt,
    titleId: event.titleId,
    summaryEn: event.summaryEn,
    summaryTet: event.summaryTet,
    summaryPt: event.summaryPt,
    summaryId: event.summaryId,
    contentEn: event.contentEn,
    contentTet: event.contentTet,
    contentPt: event.contentPt,
    contentId: event.contentId,
    posterUrl: event.posterUrl,
    bannerUrl: event.bannerUrl,
    categoryId: event.categoryId,
    tenant: event.tenant,
    locationText: event.locationText,
    minSpendUsd: event.minSpendUsd,
    isFeatured: event.isFeatured,
    mode: event.isRecurring ? "weekly" : "once",
    startsAt: isoToDiliInput(event.startsAt),
    expiresAt: isoToDiliInput(event.expiresAt),
    recurrence,
    recurrenceText: customText,
  };
}

/** Which form fields (API field names) belong to a language tab, to flag the tab on error. */
const langFields = (lang: Lang) => [`title${lang}`, `summary${lang}`, `content${lang}`];

export function EventForm({ event, categories }: { event?: EventFormData; categories: CategoryOption[] }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const isEdit = Boolean(event);

  const [s, setS] = useState<FormState>(() => initialState(event));
  const [lang, setLang] = useState<Lang>("En");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState<AdminApiError | null>(null);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const canWrite = isEdit ? can("content:update") : can("content:create");
  const canPublish = can("content:publish");
  const canDelete = isEdit && can("content:delete");
  const busy = saving || deleting;
  const savedStatus = event?.status;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setS((prev) => ({ ...prev, [key]: value }));
  const err = (name: string): string | null => localErrors[name] ?? apiError?.fieldError(name) ?? null;

  const weekly = s.type !== "NEWS" && s.mode === "weekly";
  const recurrence = draftToRecurrence(s.recurrence);
  const generatedText = recurrence ? describeRecurrence(recurrence) : "";

  const titleKey = `title${lang}` as const;
  const summaryKey = `summary${lang}` as const;
  const contentKey = `content${lang}` as const;
  const langLabel = LANGS.find((l) => l.code === lang)?.label ?? "";

  function buildBody(): { body: Record<string, unknown> } | { errors: Record<string, string> } {
    const errors: Record<string, string> = {};
    if (!s.titleEn.trim()) errors.titleEn = "An English title is required";

    const startsIso = s.startsAt ? diliInputToIso(s.startsAt) : null;
    const expiresIso = s.expiresAt ? diliInputToIso(s.expiresAt) : null;
    if (s.startsAt && !startsIso) errors.startsAt = "Not a valid date and time";
    if (s.expiresAt && !expiresIso) errors.expiresAt = "Not a valid date and time";
    if (startsIso && expiresIso && new Date(expiresIso) <= new Date(startsIso)) errors.expiresAt = "Must be after the start time";

    if (weekly) {
      const problem = recurrenceDraftError(s.recurrence);
      if (problem) errors.recurrenceJson = problem;
    }

    let minSpend: number | null = null;
    if (s.type === "PROMO" && s.minSpendUsd.trim()) {
      minSpend = Number(s.minSpendUsd);
      if (!Number.isFinite(minSpend) || minSpend < 0) errors.minSpendUsd = "Enter an amount in USD, e.g. 25";
    }
    if (Object.keys(errors).length) return { errors };

    return {
      body: {
        type: s.type,
        status: s.status,
        titleEn: s.titleEn,
        titleTet: s.titleTet,
        titlePt: s.titlePt,
        titleId: s.titleId,
        summaryEn: s.summaryEn,
        summaryTet: s.summaryTet,
        summaryPt: s.summaryPt,
        summaryId: s.summaryId,
        contentEn: s.contentEn,
        contentTet: s.contentTet,
        contentPt: s.contentPt,
        contentId: s.contentId,
        posterUrl: s.posterUrl,
        bannerUrl: s.bannerUrl,
        categoryId: s.categoryId || null,
        tenantId: s.tenant?.id ?? null,
        locationText: s.locationText,
        minSpendUsd: minSpend,
        isFeatured: s.isFeatured,
        isRecurring: weekly,
        recurrenceJson: weekly ? recurrence : null,
        ...(weekly && recurrence ? { recurrenceRule: s.recurrenceText.trim() || describeRecurrence(recurrence) } : {}),
        startsAt: startsIso,
        expiresAt: expiresIso,
      },
    };
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy || !canWrite) return;
    setApiError(null);
    setFormError(null);

    const built = buildBody();
    if ("errors" in built) {
      setLocalErrors(built.errors);
      setFormError("Some fields need attention. They are marked below.");
      return;
    }
    setLocalErrors({});

    setSaving(true);
    try {
      if (event) {
        await adminFetch(`/api/admin/happenings/${event.id}`, { method: "PATCH", body: built.body });
        toast.success("Saved");
        router.refresh();
      } else {
        const created = await adminFetch<{ id: string }>("/api/admin/happenings", { method: "POST", body: built.body });
        toast.success("Created");
        router.push(`/admin/happenings/${created.id}`);
      }
    } catch (error) {
      if (error instanceof AdminApiError) {
        setApiError(error);
        setFormError(Object.keys(error.fields).length ? "Some fields need attention. They are marked below." : error.message);
      } else {
        setFormError(errorMessage(error));
      }
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!event || busy) return;
    const ok = await confirm({
      title: `Delete "${event.titleEn}"?`,
      description: "It disappears from the public site and its uploaded images are removed. This cannot be undone.",
      danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await adminFetch(`/api/admin/happenings/${event.id}`, { method: "DELETE" });
      toast.success("Deleted");
      router.push("/admin/happenings");
    } catch (error) {
      toast.error(errorMessage(error));
      setDeleting(false);
    }
  }

  const summaryText = scheduleSummary({
    isRecurring: weekly,
    recurrenceJson: recurrence,
    recurrenceRule: weekly ? s.recurrenceText.trim() || generatedText : null,
    startsAt: s.startsAt ? diliInputToIso(s.startsAt) : null,
    expiresAt: s.expiresAt ? diliInputToIso(s.expiresAt) : null,
  });

  return (
    <form onSubmit={save} noValidate>
      {!canWrite ? (
        <div className="mb-6">
          <FormMessage kind="error">You have view-only access to this item.</FormMessage>
        </div>
      ) : null}

      <fieldset disabled={!canWrite || busy} className="min-w-0">
        <legend className="sr-only">{isEdit ? "Edit happening" : "New happening"}</legend>

        <FormSection title="Basics" description="What it is and where it belongs.">
          <Field id="type" label="Type" required error={err("type")}>
            <Select id="type" value={s.type} onChange={(e) => set("type", e.target.value as EventType)}>
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="categoryId" label="Category" error={err("categoryId")}>
            <Select id="categoryId" value={s.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">No category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEn}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="tenantId" label="Linked tenant" hint="Shows the store's name on the item and links to its page." error={err("tenantId")}>
            <TenantPicker id="tenantId" value={s.tenant} onChange={(tenant) => set("tenant", tenant)} disabled={!canWrite} />
          </Field>
          <Field id="locationText" label="Location" hint="e.g. Atrium, Ground Floor" error={err("locationText")}>
            <Input id="locationText" value={s.locationText} maxLength={200} onChange={(e) => set("locationText", e.target.value)} aria-invalid={Boolean(err("locationText"))} />
          </Field>
          {s.type === "PROMO" ? (
            <Field id="minSpendUsd" label="Minimum spend (USD)" hint='For "Shop & Spend $X" promos. Leave empty if there is no threshold.' error={err("minSpendUsd")}>
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
                  $
                </span>
                <Input id="minSpendUsd" type="number" inputMode="decimal" min={0} step="0.01" value={s.minSpendUsd} onChange={(e) => set("minSpendUsd", e.target.value)} aria-invalid={Boolean(err("minSpendUsd"))} className="pl-8" />
              </div>
            </Field>
          ) : null}
          <label className="flex items-center gap-3 self-end rounded-xl border border-line px-4 py-3 text-sm font-medium sm:col-span-2">
            <input type="checkbox" checked={s.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} className="size-4 accent-[var(--color-ocean)]" />
            <span>
              Featured
              <span className="block text-xs font-normal text-muted">Pinned first in the lists and eligible for the home page.</span>
            </span>
          </label>
        </FormSection>

        <FormSection title="Content" description="Write English first; the other languages are optional and fall back to English on the site.">
          <div className="sm:col-span-2">
            <div role="tablist" aria-label="Language" className="mb-5 flex flex-wrap gap-1.5">
              {LANGS.map((l) => {
                const selected = l.code === lang;
                const hasError = langFields(l.code).some((f) => err(f));
                const filled = Boolean(s[`title${l.code}`].trim());
                return (
                  <button
                    key={l.code}
                    type="button"
                    role="tab"
                    id={`lang-tab-${l.code}`}
                    aria-selected={selected}
                    aria-controls="lang-panel"
                    onClick={() => setLang(l.code)}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
                      selected ? "border-foreground bg-foreground text-background" : "border-line hover:bg-line/60",
                      hasError && !selected && "border-crimson text-crimson-ink",
                    )}
                  >
                    {l.label}
                    <span aria-hidden className={cn("size-1.5 rounded-full", hasError ? "bg-crimson" : filled ? "bg-emerald" : "bg-line")} />
                    <span className="sr-only">{hasError ? "has errors" : filled ? "filled in" : "empty"}</span>
                  </button>
                );
              })}
            </div>

            <div id="lang-panel" role="tabpanel" aria-labelledby={`lang-tab-${lang}`} className="grid gap-5">
              <Field id={titleKey} label={`Title (${langLabel})`} required={lang === "En"} error={err(titleKey)}>
                <Input id={titleKey} value={s[titleKey]} maxLength={200} onChange={(e) => set(titleKey, e.target.value)} aria-invalid={Boolean(err(titleKey))} />
              </Field>
              <Field id={summaryKey} label={`Summary (${langLabel})`} hint="One or two sentences for cards and search results. Up to 500 characters." error={err(summaryKey)}>
                <Textarea id={summaryKey} value={s[summaryKey]} maxLength={500} rows={3} onChange={(e) => set(summaryKey, e.target.value)} aria-invalid={Boolean(err(summaryKey))} className="min-h-24" />
              </Field>
              <div className="flex flex-col gap-1.5">
                <span aria-hidden className="text-sm font-medium">
                  Content ({langLabel})
                </span>
                <div inert={!canWrite || busy}>
                  <RichTextEditor key={contentKey} id={contentKey} label={`Content (${langLabel})`} value={s[contentKey]} onChange={(html) => set(contentKey, html)} invalid={Boolean(err(contentKey))} minHeight="14rem" />
                </div>
                {err(contentKey) ? (
                  <p role="alert" className="text-xs font-medium text-crimson-ink">
                    {err(contentKey)}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </FormSection>

        <FormSection title="Images" description="The poster is the card image; the banner is the wide header on the detail page.">
          <div>
            <ImageUpload purpose="event-poster" label="Poster" value={s.posterUrl} onChange={(url) => set("posterUrl", url)} aspect="aspect-[4/5]" disabled={!canWrite || busy} />
            {err("posterUrl") ? <p className="mt-1 text-xs font-medium text-crimson-ink">{err("posterUrl")}</p> : null}
          </div>
          <div>
            <ImageUpload purpose="event-banner" label="Banner" value={s.bannerUrl} onChange={(url) => set("bannerUrl", url)} aspect="aspect-[16/9]" hint="Wide image, 16:9 works best. PNG, JPG, WebP up to 5 MB." disabled={!canWrite || busy} />
            {err("bannerUrl") ? <p className="mt-1 text-xs font-medium text-crimson-ink">{err("bannerUrl")}</p> : null}
          </div>
        </FormSection>

        <FormSection title="Schedule" description="When it is on, in Dili time (UTC+9).">
          {s.type !== "NEWS" ? (
            <div className="sm:col-span-2">
              <div role="radiogroup" aria-label="Schedule type" className="inline-flex rounded-full border border-line p-1">
                {(
                  [
                    ["once", "One-off dates"],
                    ["weekly", "Repeats weekly"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={s.mode === value}
                    onClick={() => set("mode", value)}
                    className={cn("h-9 rounded-full px-5 text-sm font-semibold transition-colors", s.mode === value ? "bg-foreground text-background" : "text-muted hover:text-foreground")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted sm:col-span-2">News items only need a date window if you want them to expire.</p>
          )}

          {weekly ? (
            <>
              <RecurrenceBuilder id="rec" value={s.recurrence} onChange={(next) => set("recurrence", next)} error={err("recurrenceJson")} disabled={!canWrite || busy} />
              <Field id="recurrenceText" label="Schedule text" className="sm:col-span-2" hint={`Shown to visitors. Leave empty to use "${generatedText || "Every Saturday 17:00-22:00"}".`} error={err("recurrenceRule")}>
                <Input id="recurrenceText" value={s.recurrenceText} maxLength={120} placeholder={generatedText || "Every Saturday 17:00-22:00"} onChange={(e) => set("recurrenceText", e.target.value)} aria-invalid={Boolean(err("recurrenceRule"))} />
              </Field>
              <Field id="startsAt" label="Series starts" hint="Optional. Leave empty to run from now." error={err("startsAt")}>
                <DiliDateTimeInput id="startsAt" value={s.startsAt} onChange={(v) => set("startsAt", v)} invalid={Boolean(err("startsAt"))} />
              </Field>
              <Field id="expiresAt" label="Series ends" hint="Optional. After this moment the item is archived automatically." error={err("expiresAt")}>
                <DiliDateTimeInput id="expiresAt" value={s.expiresAt} onChange={(v) => set("expiresAt", v)} invalid={Boolean(err("expiresAt"))} />
              </Field>
            </>
          ) : (
            <>
              <Field id="startsAt" label="Starts" error={err("startsAt")}>
                <DiliDateTimeInput id="startsAt" value={s.startsAt} onChange={(v) => set("startsAt", v)} invalid={Boolean(err("startsAt"))} />
              </Field>
              <Field id="expiresAt" label="Expires" hint="After this moment the item is archived automatically." error={err("expiresAt")}>
                <DiliDateTimeInput id="expiresAt" value={s.expiresAt} onChange={(v) => set("expiresAt", v)} invalid={Boolean(err("expiresAt"))} />
              </Field>
            </>
          )}

          <Card className="sm:col-span-2" aria-live="polite">
            <CardBody className="flex items-start gap-3 py-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ocean/10 text-ocean-ink">
                <CalendarClock className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">How it reads</p>
                <p className="mt-0.5 font-semibold text-pretty">{summaryText}</p>
              </div>
            </CardBody>
          </Card>
        </FormSection>

        <FormSection title="Publishing" description="Drafts are only visible here. Published items appear on the public site.">
          <Field id="status" label="Status" error={err("status")} hint={canPublish ? undefined : "You can save drafts, but publishing or archiving needs the publish permission."}>
            <Select id="status" value={s.status} onChange={(e) => set("status", e.target.value as PublishStatus)}>
              {PUBLISH_STATUSES.map((v) => (
                <option key={v} value={v} disabled={!canPublish && v !== "DRAFT" && v !== savedStatus}>
                  {humanize(v)}
                </option>
              ))}
            </Select>
          </Field>
          {event ? (
            <div className="flex flex-col justify-end gap-1.5 text-sm">
              <span className="font-medium">Saved status</span>
              <span>
                <StatusBadge status={event.status} />
              </span>
            </div>
          ) : null}
        </FormSection>
      </fieldset>

      {formError ? (
        <div className="mt-6">
          <FormMessage kind="error">{formError}</FormMessage>
        </div>
      ) : null}

      <FormActions>
        {canDelete ? (
          <Button variant="ghost" onClick={remove} disabled={busy} className="mr-auto text-crimson-ink hover:bg-crimson/10">
            {deleting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
            Delete
          </Button>
        ) : null}
        <Link href="/admin/happenings" className={buttonVariants({ variant: "outline" })}>
          {canWrite ? "Cancel" : "Back"}
        </Link>
        {canWrite ? (
          <Button type="submit" disabled={busy}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create"}
          </Button>
        ) : null}
      </FormActions>
    </form>
  );
}

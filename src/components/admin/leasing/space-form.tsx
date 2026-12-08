"use client";

import { Loader2, Lock, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { Card, CardBody, FormActions, FormSection } from "@/components/admin/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/field";
import { formatUsd } from "@/lib/format";
import { PdfUpload } from "./pdf-upload";
import { SelectBox } from "./select-box";
import { TagInput } from "./tag-input";
import {
  SPACE_STATUSES,
  SPACE_STATUS_LABELS,
  SPACE_TYPES,
  SPACE_TYPE_LABELS,
  toSpaceDto,
  type BuildingOption,
  type SpaceDto,
  type SpaceRowLike,
  type SpaceStatus,
  type SpaceType,
} from "./types";

interface Values {
  code: string;
  buildingId: string;
  floorId: string;
  spaceType: SpaceType;
  areaSqm: string;
  monthlyRateUsd: string;
  status: SpaceStatus;
  isFeatured: boolean;
  floorplanPdfUrl: string | null;
  amenities: string[];
  descriptionEn: string;
  descriptionTet: string;
  descriptionPt: string;
  descriptionId: string;
}

const num = (n: number): string => (Number.isFinite(n) ? String(n) : "");

function toValues(space: SpaceDto | null, buildings: BuildingOption[]): Values {
  return {
    code: space?.code ?? "",
    buildingId: space?.buildingId ?? buildings[0]?.id ?? "",
    floorId: space?.floorId ?? "",
    spaceType: space?.spaceType ?? "RETAIL",
    areaSqm: space ? num(space.areaSqm) : "",
    monthlyRateUsd: space ? num(space.monthlyRateUsd) : "",
    status: space?.status ?? "AVAILABLE",
    isFeatured: space?.isFeatured ?? false,
    floorplanPdfUrl: space?.floorplanPdfUrl ?? null,
    amenities: space?.amenities ?? [],
    descriptionEn: space?.descriptionEn ?? "",
    descriptionTet: space?.descriptionTet ?? "",
    descriptionPt: space?.descriptionPt ?? "",
    descriptionId: space?.descriptionId ?? "",
  };
}

function validate(v: Values): Record<string, string> {
  const errors: Record<string, string> = {};
  if (v.code.trim().length < 2) errors.code = "Enter a unit code (at least 2 characters).";
  else if (!/^[A-Za-z0-9._-]+$/.test(v.code.trim())) errors.code = "Letters, digits, . _ - only.";
  if (!v.buildingId) errors.buildingId = "Choose a building.";
  const area = Number(v.areaSqm);
  if (v.areaSqm.trim() === "" || !(area > 0)) errors.areaSqm = "Enter an area above 0 sqm.";
  const rate = Number(v.monthlyRateUsd);
  if (v.monthlyRateUsd.trim() === "" || !(rate >= 0)) errors.monthlyRateUsd = "Enter the monthly rate in USD.";
  return errors;
}

function toPayload(v: Values) {
  return {
    code: v.code.trim(),
    buildingId: v.buildingId,
    floorId: v.floorId || null,
    spaceType: v.spaceType,
    areaSqm: Number(v.areaSqm),
    monthlyRateUsd: Number(v.monthlyRateUsd),
    status: v.status,
    isFeatured: v.isFeatured,
    floorplanPdfUrl: v.floorplanPdfUrl,
    amenities: v.amenities,
    descriptionEn: v.descriptionEn,
    descriptionTet: v.descriptionTet,
    descriptionPt: v.descriptionPt,
    descriptionId: v.descriptionId,
  };
}

const LANGUAGES = [
  { key: "descriptionEn", label: "Description (English)" },
  { key: "descriptionTet", label: "Description (Tetun)" },
  { key: "descriptionPt", label: "Description (Portuguese)" },
  { key: "descriptionId", label: "Description (Indonesian)" },
] as const;

export function SpaceForm({ space, buildings }: { space: SpaceDto | null; buildings: BuildingOption[] }) {
  const uid = useId();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();

  const isNew = space === null;
  const canSave = isNew ? can("leasingSpace:create") : can("leasingSpace:update");
  const canDelete = !isNew && can("leasingSpace:delete");

  const [base, setBase] = useState<Values>(() => toValues(space, buildings));
  const [values, setValues] = useState<Values>(base);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const dirty = isNew || JSON.stringify(values) !== JSON.stringify(base);
  const readOnly = !canSave;
  const busy = saving || deleting;

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      if (!(key in e)) return e;
      const { [key]: _drop, ...rest } = e;
      return rest;
    });
  };

  const floors = buildings.find((b) => b.id === values.buildingId)?.floors ?? [];
  const area = Number(values.areaSqm);
  const rate = Number(values.monthlyRateUsd);
  const perSqm = area > 0 && rate >= 0 && values.monthlyRateUsd.trim() !== "" ? rate / area : null;

  const field = (name: string) => errors[name] ?? null;
  const ids = (name: string) => ({
    id: `${uid}-${name}`,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${uid}-${name}-error` : undefined,
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (readOnly || busy) return;
    setFormError(null);

    const found = validate(values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      setFormError("Please fix the highlighted fields.");
      return;
    }

    setSaving(true);
    try {
      if (isNew) {
        const created = await adminFetch<{ id: string }>("/api/admin/leasing-spaces", { method: "POST", body: toPayload(values) });
        toast.success("Leasing space created.");
        router.replace(`/admin/leasing/${created.id}`);
        router.refresh();
      } else {
        const updated = await adminFetch<SpaceRowLike>(`/api/admin/leasing-spaces/${space.id}`, { method: "PATCH", body: toPayload(values) });
        const next = toValues(toSpaceDto(updated), buildings);
        setBase(next);
        setValues(next);
        setErrors({});
        toast.success("Changes saved.");
        router.refresh();
      }
    } catch (error) {
      if (error instanceof AdminApiError) {
        const mapped: Record<string, string> = {};
        for (const [name, messages] of Object.entries(error.fields)) {
          const key = name.startsWith("amenities") ? "amenities" : name;
          mapped[key] = messages[0] ?? "Invalid value";
        }
        setErrors(mapped);
      }
      setFormError(errorMessage(error));
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!space) return;
    const ok = await confirm({
      title: `Delete space ${space.code}?`,
      description: (
        <>
          This removes the unit from the public leasing listings{space.inquiryCount > 0 ? `. ${space.inquiryCount} linked enquir${space.inquiryCount === 1 ? "y keeps its" : "ies keep their"} text but lose the link to this space` : ""}. This cannot be undone.
        </>
      ),
      confirmLabel: "Delete space",
      danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await adminFetch(`/api/admin/leasing-spaces/${space.id}`, { method: "DELETE" });
      toast.success(`Space ${space.code} deleted.`);
      router.replace("/admin/leasing");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <Card>
        <CardBody className="px-5 pt-6 pb-0">
          {readOnly ? (
            <p className="mb-6 flex items-center gap-2 rounded-xl border border-line bg-background px-4 py-3 text-sm text-muted">
              <Lock className="size-4 shrink-0" aria-hidden />
              Your role can view leasing spaces but not change them.
            </p>
          ) : null}

          <FormSection title="Unit" description="Where the unit is and what it is.">
            <Field id={`${uid}-code`} label="Unit code" required error={field("code")} hint="Shown publicly, e.g. DC-A-101.">
              <Input {...ids("code")} value={values.code} onChange={(e) => set("code", e.target.value)} disabled={readOnly} maxLength={30} autoComplete="off" className="uppercase" />
            </Field>
            <Field id={`${uid}-spaceType`} label="Space type" required error={field("spaceType")}>
              <SelectBox {...ids("spaceType")} value={values.spaceType} onChange={(e) => set("spaceType", e.target.value as SpaceType)} disabled={readOnly}>
                {SPACE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {SPACE_TYPE_LABELS[t]}
                  </option>
                ))}
              </SelectBox>
            </Field>
            <Field id={`${uid}-buildingId`} label="Building" required error={field("buildingId")}>
              <SelectBox
                {...ids("buildingId")}
                value={values.buildingId}
                onChange={(e) => {
                  setValues((v) => ({ ...v, buildingId: e.target.value, floorId: "" }));
                  setErrors(({ buildingId: _b, floorId: _f, ...rest }) => rest);
                }}
                disabled={readOnly}
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.shortName})
                  </option>
                ))}
              </SelectBox>
            </Field>
            <Field id={`${uid}-floorId`} label="Floor" error={field("floorId")} hint={floors.length === 0 ? "This building has no floors defined yet." : undefined}>
              <SelectBox {...ids("floorId")} value={values.floorId} onChange={(e) => set("floorId", e.target.value)} disabled={readOnly || floors.length === 0}>
                <option value="">No specific floor</option>
                {floors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} · {f.name}
                  </option>
                ))}
              </SelectBox>
            </Field>
          </FormSection>

          <FormSection title="Size & price" description="Prices are in US dollars, per month for the whole unit.">
            <Field id={`${uid}-areaSqm`} label="Area (sqm)" required error={field("areaSqm")}>
              <Input {...ids("areaSqm")} type="number" inputMode="decimal" min="0" step="0.01" value={values.areaSqm} onChange={(e) => set("areaSqm", e.target.value)} disabled={readOnly} />
            </Field>
            <Field
              id={`${uid}-monthlyRateUsd`}
              label="Monthly rate (USD)"
              required
              error={field("monthlyRateUsd")}
              hint={perSqm !== null ? `${formatUsd(perSqm)} per sqm per month` : "Whole-unit rent per month."}
            >
              <div className="relative">
                <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
                  $
                </span>
                <Input {...ids("monthlyRateUsd")} type="number" inputMode="decimal" min="0" step="0.01" value={values.monthlyRateUsd} onChange={(e) => set("monthlyRateUsd", e.target.value)} disabled={readOnly} className="pl-8" />
              </div>
            </Field>
            <Field id={`${uid}-status`} label="Status" error={field("status")}>
              <SelectBox {...ids("status")} value={values.status} onChange={(e) => set("status", e.target.value as SpaceStatus)} disabled={readOnly}>
                {SPACE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {SPACE_STATUS_LABELS[s]}
                  </option>
                ))}
              </SelectBox>
            </Field>
            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={values.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} disabled={readOnly} className="mt-0.5 size-5 shrink-0 accent-ocean" />
                <span>
                  <span className="font-medium">Featured unit</span>
                  <span className="block text-xs text-muted">Highlight it first on the public leasing page.</span>
                </span>
              </label>
            </div>
          </FormSection>

          <FormSection title="Descriptions" description="Shown on the public leasing page, in each visitor's language.">
            {LANGUAGES.map((l) => (
              <Field key={l.key} id={`${uid}-${l.key}`} label={l.label} error={field(l.key)} className="sm:col-span-2">
                <Textarea {...ids(l.key)} value={values[l.key]} onChange={(e) => set(l.key, e.target.value)} disabled={readOnly} maxLength={2000} rows={4} className="min-h-24" />
              </Field>
            ))}
          </FormSection>

          <FormSection title="Amenities & floorplan" description="Features tenants can expect, and a PDF floorplan prospects can download.">
            <Field id={`${uid}-amenities`} label="Amenities" error={field("amenities")} className="sm:col-span-2">
              <TagInput id={`${uid}-amenities`} value={values.amenities} onChange={(tags) => set("amenities", tags)} disabled={readOnly} invalid={Boolean(errors.amenities)} describedBy={errors.amenities ? `${uid}-amenities-error` : undefined} />
            </Field>
            <div className="sm:col-span-2">
              <PdfUpload value={values.floorplanPdfUrl} onChange={(url) => set("floorplanPdfUrl", url)} disabled={readOnly} error={field("floorplanPdfUrl")} />
            </div>
          </FormSection>

          <div className="pt-2" />
          <FormActions>
            {formError ? (
              <div className="mr-auto min-w-0 flex-1">
                <FormMessage kind="error">{formError}</FormMessage>
              </div>
            ) : null}
            {canDelete ? (
              <Button variant="outline" onClick={onDelete} disabled={busy} className={formError ? "" : "mr-auto"}>
                {deleting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4 text-crimson-ink" aria-hidden />}
                Delete
              </Button>
            ) : null}
            <Link href="/admin/leasing" className={buttonVariants({ variant: "ghost" })}>
              {readOnly ? "Back to spaces" : "Cancel"}
            </Link>
            {readOnly ? null : (
              <Button type="submit" disabled={busy || !dirty}>
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {isNew ? "Create space" : "Save changes"}
              </Button>
            )}
          </FormActions>
        </CardBody>
      </Card>
    </form>
  );
}

"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { useCan, useToast } from "@/components/admin/providers";
import { Card, CardBody, FormActions, FormSection } from "@/components/admin/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/field";
import { slugify } from "@/lib/slug";
import { cn } from "@/lib/utils";
import { SelectBox, Toggle } from "./form-controls";
import { emptyHours, fromOpeningHours, toOpeningHours, validateHours, type HoursState } from "./opening-hours";
import { OpeningHoursEditor } from "./opening-hours-editor";
import { TenantLogoField, type QueuedLogo } from "./tenant-logo-field";
import {
  CATEGORY_KIND_LABELS,
  categoryFitsType,
  isTenantType,
  TENANT_TYPE_OPTIONS,
  type BuildingOption,
  type CategoryOption,
  type TenantFormData,
  type TenantTypeValue,
} from "./tenant-types";

type DescriptionKey = "descriptionEn" | "descriptionTet" | "descriptionPt" | "descriptionId";

const LANGUAGES: { key: DescriptionKey; label: string }[] = [
  { key: "descriptionEn", label: "English" },
  { key: "descriptionTet", label: "Tetun" },
  { key: "descriptionPt", label: "Português" },
  { key: "descriptionId", label: "Indonesia" },
];

interface FormState {
  name: string;
  slug: string;
  /** Once the slug has been typed in (or exists already) it stops following the name. */
  slugTouched: boolean;
  legalName: string;
  tenantType: TenantTypeValue;
  categoryId: string;
  buildingId: string;
  floorId: string;
  unitNumber: string;
  descriptionEn: string;
  descriptionTet: string;
  descriptionPt: string;
  descriptionId: string;
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  instagram: string;
  facebook: string;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: string;
  hours: HoursState;
}

function initialState(t?: TenantFormData): FormState {
  return {
    name: t?.name ?? "",
    slug: t?.slug ?? "",
    slugTouched: t !== undefined,
    legalName: t?.legalName ?? "",
    tenantType: t?.tenantType ?? "RETAIL",
    categoryId: t?.categoryId ?? "",
    buildingId: t?.buildingId ?? "",
    floorId: t?.floorId ?? "",
    unitNumber: t?.unitNumber ?? "",
    descriptionEn: t?.descriptionEn ?? "",
    descriptionTet: t?.descriptionTet ?? "",
    descriptionPt: t?.descriptionPt ?? "",
    descriptionId: t?.descriptionId ?? "",
    phone: t?.phone ?? "",
    whatsapp: t?.whatsapp ?? "",
    email: t?.email ?? "",
    website: t?.website ?? "",
    instagram: t?.instagram ?? "",
    facebook: t?.facebook ?? "",
    isFeatured: t?.isFeatured ?? false,
    isActive: t?.isActive ?? true,
    sortOrder: String(t?.sortOrder ?? 0),
    hours: t ? fromOpeningHours(t.openingHoursJson) : emptyHours(),
  };
}

/**
 * Create / edit form for one tenant.
 *
 * Permissions (the API enforces them; the UI only mirrors them):
 *  - create: page needs `tenant:create`.
 *  - edit: `tenant:update` edits everything; `tenant:feature` alone (Marketing) sees the form read-only
 *    except the Featured switch, which saves immediately with `{ isFeatured }` only.
 *  - logo: `logo:upload` uploads, `tenant:update` may also remove it.
 */
export function TenantForm({ tenant, buildings, categories }: { tenant?: TenantFormData; buildings: BuildingOption[]; categories: CategoryOption[] }) {
  const router = useRouter();
  const toast = useToast();
  const can = useCan();
  const uid = useId();

  const isEdit = tenant !== undefined;
  const readOnly = isEdit && !can("tenant:update");
  const canFeatureOnly = readOnly && can("tenant:feature");
  const canUploadLogo = can("logo:upload");

  const [s, setS] = useState<FormState>(() => initialState(tenant));
  const [lang, setLang] = useState<DescriptionKey>("descriptionEn");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [featuredBusy, setFeaturedBusy] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(tenant?.logoUrl ?? null);
  const [queuedLogo, setQueuedLogo] = useState<QueuedLogo | null>(null);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setS((prev) => ({ ...prev, [key]: value }));
    if (errors[key as string]) setErrors((prev) => ({ ...prev, [key as string]: [] }));
  }

  const slug = s.slugTouched ? s.slug : slugify(s.name);
  const building = buildings.find((b) => b.id === s.buildingId);
  const fittingCategories = categories.filter((c) => categoryFitsType(c.kind, s.tenantType));
  const categoryKinds = [...new Set(fittingCategories.map((c) => c.kind))];
  const categoryMissing = s.categoryId !== "" && !fittingCategories.some((c) => c.id === s.categoryId);
  const hoursErrors = attempted ? validateHours(s.hours) : {};
  const hoursServerError = Object.entries(errors).find(([key, list]) => key.startsWith("openingHoursJson") && list.length > 0)?.[1][0];

  const fieldError = (name: string) => errors[name]?.[0] ?? null;
  const control = (name: string) => ({
    id: `${uid}-${name}`,
    "aria-invalid": fieldError(name) ? (true as const) : undefined,
    "aria-describedby": fieldError(name) ? `${uid}-${name}-error` : undefined,
  });

  /** A missing name / bad sort order (everything else is validated by the API). */
  function localErrors(): Record<string, string[]> {
    const out: Record<string, string[]> = {};
    if (!s.name.trim()) out.name = ["Enter the tenant's name"];
    if (!/^\d{1,6}$/.test(s.sortOrder.trim())) out.sortOrder = ["Use a whole number from 0 to 100000"];
    return out;
  }

  function buildBody() {
    const text = (v: string) => v.trim();
    return {
      name: text(s.name),
      ...(slug ? { slug } : {}),
      legalName: text(s.legalName),
      tenantType: s.tenantType,
      categoryId: s.categoryId || null,
      buildingId: s.buildingId || null,
      floorId: s.floorId || null,
      unitNumber: text(s.unitNumber),
      descriptionEn: text(s.descriptionEn),
      descriptionTet: text(s.descriptionTet),
      descriptionPt: text(s.descriptionPt),
      descriptionId: text(s.descriptionId),
      openingHoursJson: toOpeningHours(s.hours),
      phone: text(s.phone),
      whatsapp: text(s.whatsapp),
      email: text(s.email),
      website: text(s.website) || null,
      instagram: text(s.instagram) || null,
      facebook: text(s.facebook) || null,
      isFeatured: s.isFeatured,
      isActive: s.isActive,
      sortOrder: Number(s.sortOrder),
    };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (readOnly || saving) return;

    setAttempted(true);
    setFormError(null);
    const local = localErrors();
    const hoursInvalid = Object.keys(validateHours(s.hours)).length > 0;
    if (Object.keys(local).length > 0 || hoursInvalid) {
      setErrors(local);
      toast.error("Some fields need attention.");
      return;
    }
    setErrors({});
    setSaving(true);

    try {
      if (tenant) {
        await adminFetch(`/api/admin/tenants/${tenant.id}`, { method: "PATCH", body: buildBody() });
        toast.success("Tenant saved.");
        router.refresh();
      } else {
        const created = await adminFetch<{ id: string }>("/api/admin/tenants", { method: "POST", body: buildBody() });
        if (queuedLogo) {
          try {
            const body = new FormData();
            body.set("file", queuedLogo.file);
            await adminFetch(`/api/admin/tenants/${created.id}/logo`, { method: "POST", body });
          } catch (error) {
            toast.error(`The tenant was created, but its logo could not be uploaded: ${errorMessage(error)}`);
          }
        }
        toast.success("Tenant created.");
        router.push(`/admin/tenants/${created.id}`);
        return; // keep the button disabled while navigating
      }
    } catch (error) {
      if (error instanceof AdminApiError) setErrors(error.fields);
      setFormError(errorMessage(error));
      toast.error(errorMessage(error));
    }
    setSaving(false);
  }

  /** Marketing: flag a tenant as featured without touching anything else. */
  async function saveFeatured(next: boolean) {
    if (!tenant) return;
    setFeaturedBusy(true);
    try {
      await adminFetch(`/api/admin/tenants/${tenant.id}`, { method: "PATCH", body: { isFeatured: next } });
      set("isFeatured", next);
      toast.success(next ? "Marked as featured." : "No longer featured.");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setFeaturedBusy(false);
    }
  }

  async function removeLogo() {
    if (!tenant) return;
    try {
      await adminFetch(`/api/admin/tenants/${tenant.id}`, { method: "PATCH", body: { logoUrl: null } });
      setLogoUrl(null);
      toast.success("Logo removed.");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = LANGUAGES[(index + step + LANGUAGES.length) % LANGUAGES.length]!;
    setLang(next.key);
    document.getElementById(`${uid}-tab-${next.key}`)?.focus();
  }

  const activeLang = LANGUAGES.find((l) => l.key === lang)!;

  return (
    <form onSubmit={submit} noValidate aria-label={isEdit ? "Edit tenant" : "New tenant"}>
      <Card>
        <CardBody>
          {readOnly ? (
            <div className="mb-6">
              <p role="note" className="rounded-xl border border-line bg-line/40 px-4 py-3 text-sm font-medium">
                You have view-only access to this tenant.{canFeatureOnly ? " You can still change whether it is featured." : ""}
              </p>
            </div>
          ) : null}
          {formError ? (
            <div className="mb-6">
              <FormMessage kind="error">{formError}</FormMessage>
            </div>
          ) : null}

          <fieldset disabled={readOnly} className="min-w-0">
            <FormSection title="Identity" description="How the tenant is named and listed on the website.">
              <Field id={`${uid}-name`} label="Name" required error={fieldError("name")}>
                <Input {...control("name")} value={s.name} maxLength={160} autoComplete="off" onChange={(e) => set("name", e.target.value)} />
              </Field>
              <Field id={`${uid}-legalName`} label="Legal name" error={fieldError("legalName")}>
                <Input {...control("legalName")} value={s.legalName} maxLength={200} autoComplete="off" onChange={(e) => set("legalName", e.target.value)} />
              </Field>
              <Field
                id={`${uid}-slug`}
                label="Slug"
                error={fieldError("slug")}
                hint={isEdit ? "The tenant's web address. Changing it breaks existing links. Bulk logo files are matched on it." : "Filled in from the name. Lowercase letters, numbers and hyphens."}
              >
                <Input
                  {...control("slug")}
                  value={slug}
                  maxLength={120}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setS((prev) => ({ ...prev, slug: e.target.value, slugTouched: true }));
                    if (errors.slug) setErrors((prev) => ({ ...prev, slug: [] }));
                  }}
                />
              </Field>
              <Field id={`${uid}-tenantType`} label="Tenant type" required error={fieldError("tenantType")}>
                <SelectBox
                  {...control("tenantType")}
                  value={s.tenantType}
                  onChange={(e) => {
                    const type = e.target.value;
                    if (!isTenantType(type)) return;
                    // A category that no longer fits the new type is dropped.
                    const keep = categories.some((c) => c.id === s.categoryId && categoryFitsType(c.kind, type));
                    setS((prev) => ({ ...prev, tenantType: type, categoryId: keep ? prev.categoryId : "" }));
                  }}
                >
                  {TENANT_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </SelectBox>
              </Field>
              <Field id={`${uid}-categoryId`} label="Category" error={fieldError("categoryId")} hint="Only categories that fit the tenant type are offered.">
                <SelectBox {...control("categoryId")} value={s.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                  <option value="">No category</option>
                  {categoryMissing ? <option value={s.categoryId}>{tenant?.categoryName ?? "Current category"} (not in the active list)</option> : null}
                  {categoryKinds.map((kind) => (
                    <optgroup key={kind} label={CATEGORY_KIND_LABELS[kind] ?? kind}>
                      {fittingCategories
                        .filter((c) => c.kind === kind)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameEn}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </SelectBox>
              </Field>
            </FormSection>

            <FormSection title="Location" description="Where visitors find the tenant inside the precinct.">
              <Field id={`${uid}-buildingId`} label="Building" error={fieldError("buildingId")}>
                <SelectBox
                  {...control("buildingId")}
                  value={s.buildingId}
                  onChange={(e) => setS((prev) => ({ ...prev, buildingId: e.target.value, floorId: "" }))}
                >
                  <option value="">Not placed</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </SelectBox>
              </Field>
              <Field
                id={`${uid}-floorId`}
                label="Floor"
                error={fieldError("floorId")}
                hint={!building ? "Choose a building first." : building.floors.length === 0 ? "This building has no floors yet. Add them under Buildings & categories." : undefined}
              >
                <SelectBox {...control("floorId")} value={s.floorId} disabled={readOnly || !building || building.floors.length === 0} onChange={(e) => set("floorId", e.target.value)}>
                  <option value="">No floor</option>
                  {building?.floors.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} · {f.name}
                    </option>
                  ))}
                </SelectBox>
              </Field>
              <Field id={`${uid}-unitNumber`} label="Unit number" error={fieldError("unitNumber")} hint="For example G-12 or Suite 304.">
                <Input {...control("unitNumber")} value={s.unitNumber} maxLength={40} autoComplete="off" onChange={(e) => set("unitNumber", e.target.value)} />
              </Field>
            </FormSection>

            <FormSection title="Description" description="Shown on the tenant's page. Fill in as many languages as you can; the website falls back to English.">
              <div className="sm:col-span-2">
                <div role="tablist" aria-label="Description language" className="mb-3 inline-flex flex-wrap gap-1 rounded-full border border-line p-1">
                  {LANGUAGES.map((l, i) => {
                    const selected = l.key === lang;
                    const filled = s[l.key].trim() !== "";
                    return (
                      <button
                        key={l.key}
                        id={`${uid}-tab-${l.key}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-controls={`${uid}-panel`}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setLang(l.key)}
                        onKeyDown={(e) => onTabKey(e, i)}
                        className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors", selected ? "bg-foreground text-background" : "text-muted hover:text-foreground")}
                      >
                        {l.label}
                        <span className={cn("size-1.5 rounded-full", filled ? "bg-emerald" : "bg-line")} aria-hidden />
                        <span className="sr-only">{filled ? "(filled in)" : "(empty)"}</span>
                      </button>
                    );
                  })}
                </div>
                <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${lang}`}>
                  <Field id={`${uid}-${lang}`} label={`Description (${activeLang.label})`} error={fieldError(lang)} hint={`${s[lang].length} / 4000`}>
                    <Textarea
                      {...control(lang)}
                      value={s[lang]}
                      maxLength={4000}
                      rows={7}
                      onChange={(e) => set(lang, e.target.value)}
                    />
                  </Field>
                </div>
              </div>
            </FormSection>

            <FormSection title="Contact" description="Optional. Shown as buttons on the tenant's page.">
              <Field id={`${uid}-phone`} label="Phone" error={fieldError("phone")} hint="+670 7723 4567">
                <Input {...control("phone")} type="tel" value={s.phone} autoComplete="off" onChange={(e) => set("phone", e.target.value)} />
              </Field>
              <Field id={`${uid}-whatsapp`} label="WhatsApp" error={fieldError("whatsapp")}>
                <Input {...control("whatsapp")} type="tel" value={s.whatsapp} autoComplete="off" onChange={(e) => set("whatsapp", e.target.value)} />
              </Field>
              <Field id={`${uid}-email`} label="Email" error={fieldError("email")}>
                <Input {...control("email")} type="email" value={s.email} autoComplete="off" onChange={(e) => set("email", e.target.value)} />
              </Field>
              <Field id={`${uid}-website`} label="Website" error={fieldError("website")} hint="Starts with https://">
                <Input {...control("website")} type="text" inputMode="url" value={s.website} autoComplete="off" onChange={(e) => set("website", e.target.value)} />
              </Field>
              <Field id={`${uid}-instagram`} label="Instagram" error={fieldError("instagram")} hint="Handle only, with or without @.">
                <Input {...control("instagram")} value={s.instagram} autoComplete="off" onChange={(e) => set("instagram", e.target.value)} />
              </Field>
              <Field id={`${uid}-facebook`} label="Facebook" error={fieldError("facebook")} hint="Page handle only.">
                <Input {...control("facebook")} value={s.facebook} autoComplete="off" onChange={(e) => set("facebook", e.target.value)} />
              </Field>
            </FormSection>

            <FormSection title="Opening hours" description="Weekly hours in Dili time. They drive the Open now / Closed badge on the website.">
              <OpeningHoursEditor value={s.hours} onChange={(hours) => setS((prev) => ({ ...prev, hours }))} errors={hoursErrors} disabled={readOnly} />
              {hoursServerError ? (
                <p role="alert" className="text-xs font-medium text-crimson-ink sm:col-span-2">
                  {hoursServerError}
                </p>
              ) : null}
            </FormSection>

            <FormSection title="Logo" description="One logo per tenant. It sits on a white plate in listings.">
              <TenantLogoField
                tenantId={tenant?.id}
                name={s.name}
                logoUrl={logoUrl}
                onUploaded={setLogoUrl}
                onRemove={removeLogo}
                queued={queuedLogo}
                onQueue={setQueuedLogo}
                canUpload={canUploadLogo}
                canRemove={isEdit && can("tenant:update")}
              />
            </FormSection>
          </fieldset>

          <FormSection title="Visibility" description="Control where and whether the tenant appears.">
            <Toggle
              checked={s.isFeatured}
              onChange={(next) => (canFeatureOnly ? void saveFeatured(next) : set("isFeatured", next))}
              disabled={readOnly && !canFeatureOnly}
              busy={featuredBusy}
              label="Featured"
              description={canFeatureOnly ? "Saves immediately. Featured tenants are highlighted on the home page." : "Featured tenants are highlighted on the home page."}
            />
            <Toggle
              checked={s.isActive}
              onChange={(next) => set("isActive", next)}
              disabled={readOnly}
              label="Active"
              description="Inactive tenants are hidden from the website but kept here."
            />
            <Field id={`${uid}-sortOrder`} label="Sort order" error={fieldError("sortOrder")} hint="Lower numbers come first in listings.">
              <Input {...control("sortOrder")} type="number" inputMode="numeric" min={0} max={100000} value={s.sortOrder} disabled={readOnly} onChange={(e) => set("sortOrder", e.target.value)} />
            </Field>
          </FormSection>

          <FormActions>
            <Link href="/admin/tenants" className={buttonVariants({ variant: "ghost", size: "md" })}>
              {readOnly ? "Back to tenants" : "Cancel"}
            </Link>
            {!readOnly ? (
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                {saving ? "Saving…" : isEdit ? "Save changes" : "Create tenant"}
              </Button>
            ) : null}
          </FormActions>
        </CardBody>
      </Card>
    </form>
  );
}

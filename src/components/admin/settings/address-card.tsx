"use client";

import { useId } from "react";
import { Field, Input } from "@/components/ui/field";
import { SettingCard, useSettingForm, type BuildResult } from "./setting-form";
import type { AddressSetting, SettingMeta } from "./types";
import { optionalLine, parseCoordinate, requiredLine } from "./validate";

/** Coordinates are edited as text so a half-typed "-8." is not rejected on the way. */
interface AddressForm {
  street: string;
  district: string;
  city: string;
  country: string;
  landmark: string;
  operator: string;
  group: string;
  lat: string;
  lng: string;
}

const toForm = (a: AddressSetting): AddressForm => ({
  street: a.street,
  district: a.district,
  city: a.city,
  country: a.country,
  landmark: a.landmark ?? "",
  operator: a.operator,
  group: a.group,
  lat: a.lat === null ? "" : String(a.lat),
  lng: a.lng === null ? "" : String(a.lng),
});

function build(s: AddressForm): BuildResult<AddressForm> {
  const errors: Record<string, string> = {};
  const required: [keyof AddressForm, number, string][] = [
    ["street", 120, "Street"],
    ["district", 80, "District"],
    ["city", 80, "City"],
    ["country", 80, "Country"],
    ["operator", 120, "Operator"],
    ["group", 120, "Group"],
  ];
  for (const [key, max, label] of required) {
    const error = requiredLine(s[key], max, label);
    if (error) errors[key] = error;
  }
  const landmarkError = optionalLine(s.landmark, 120);
  if (landmarkError) errors.landmark = landmarkError;
  const lat = parseCoordinate(s.lat, -90, 90, "Latitude");
  const lng = parseCoordinate(s.lng, -180, 180, "Longitude");
  if (lat.error) errors.lat = lat.error;
  if (lng.error) errors.lng = lng.error;

  const clean = (v: string) => v.trim();
  const normalized: AddressForm = {
    street: clean(s.street),
    district: clean(s.district),
    city: clean(s.city),
    country: clean(s.country),
    landmark: clean(s.landmark),
    operator: clean(s.operator),
    group: clean(s.group),
    lat: lat.value === null ? "" : String(lat.value),
    lng: lng.value === null ? "" : String(lng.value),
  };
  return {
    payload: { ...normalized, landmark: normalized.landmark, lat: lat.value, lng: lng.value },
    normalized,
    errors,
  };
}

export function AddressCard({ initial, meta }: { initial: AddressSetting; meta: SettingMeta }) {
  const uid = useId();
  const form = useSettingForm("address", toForm(initial), build);
  const { state, errors, update } = form;

  const text = (key: keyof AddressForm, label: string, opts: { required?: boolean; hint?: string; max: number; wide?: boolean }) => (
    <Field id={`${uid}-${key}`} label={label} required={opts.required} error={errors[key]} hint={opts.hint} className={opts.wide ? "sm:col-span-2" : undefined}>
      <Input id={`${uid}-${key}`} value={state[key]} onChange={(e) => update({ [key]: e.target.value })} maxLength={opts.max} aria-invalid={Boolean(errors[key])} />
    </Field>
  );

  return (
    <SettingCard id="address" title="Address & ownership" description="Used on the Contact page, in the footer and in search-engine data." meta={meta} form={form}>
      <div className="grid gap-5 sm:grid-cols-2">
        {text("street", "Street", { required: true, max: 120, wide: true })}
        {text("district", "District", { required: true, max: 80 })}
        {text("city", "City", { required: true, max: 80 })}
        {text("country", "Country", { required: true, max: 80 })}
        {text("landmark", "Landmark", { max: 120, hint: "Optional, e.g. “Near Delta 2 / Delta 3”." })}
        {text("operator", "Operator", { required: true, max: 120, hint: "The operating company." })}
        {text("group", "Group", { required: true, max: 120, hint: "The parent group." })}
        <Field id={`${uid}-lat`} label="Latitude" error={errors.lat} hint="Optional, decimal degrees (−90 to 90).">
          <Input id={`${uid}-lat`} inputMode="decimal" value={state.lat} onChange={(e) => update({ lat: e.target.value })} aria-invalid={Boolean(errors.lat)} />
        </Field>
        <Field id={`${uid}-lng`} label="Longitude" error={errors.lng} hint="Optional, decimal degrees (−180 to 180).">
          <Input id={`${uid}-lng`} inputMode="decimal" value={state.lng} onChange={(e) => update({ lng: e.target.value })} aria-invalid={Boolean(errors.lng)} />
        </Field>
      </div>
    </SettingCard>
  );
}

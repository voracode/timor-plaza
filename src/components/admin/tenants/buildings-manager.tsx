"use client";

import { Layers, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { Drawer } from "@/components/admin/drawer";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { Card, CardHeader, EmptyState } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/field";
import { Toggle } from "./form-controls";

export interface FloorDto {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface BuildingDto {
  id: string;
  code: string;
  name: string;
  shortName: string;
  descriptionEn: string | null;
  descriptionTet: string | null;
  descriptionPt: string | null;
  descriptionId: string | null;
  sortOrder: number;
  isActive: boolean;
  tenantCount: number;
  spaceCount: number;
  floors: FloorDto[];
}

type Editor = { kind: "building"; building: BuildingDto } | { kind: "floor"; building: BuildingDto; floor: FloorDto | null };

/** Buildings and their floors, with edit drawers. Category data is shown separately (read-only). */
export function BuildingsManager({ buildings }: { buildings: BuildingDto[] }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const canManage = can("building:manage");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function deleteFloor(building: BuildingDto, floor: FloorDto) {
    const ok = await confirm({
      title: `Delete floor ${floor.code}?`,
      description: `${floor.name} will be removed from ${building.name}. A floor that still has tenants or leasing spaces cannot be deleted; move them first.`,
      confirmLabel: "Delete floor",
      danger: true,
    });
    if (!ok) return;
    setDeleting(floor.id);
    try {
      await adminFetch(`/api/admin/floors/${floor.id}`, { method: "DELETE" });
      toast.success(`Floor ${floor.code} deleted.`);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(null);
    }
  }

  function done(message: string) {
    toast.success(message);
    setEditor(null);
    router.refresh();
  }

  if (buildings.length === 0) {
    return (
      <Card>
        <EmptyState icon={<Layers className="size-6" aria-hidden />} title="No buildings" description="The precinct's buildings have not been set up yet." />
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-2">
        {buildings.map((b) => (
          <Card key={b.id}>
            <CardHeader
              title={
                <span className="flex flex-wrap items-center gap-2">
                  {b.name}
                  <Badge tone="ocean">{b.shortName}</Badge>
                  <Badge tone={b.isActive ? "emerald" : "neutral"}>{b.isActive ? "Active" : "Hidden"}</Badge>
                </span>
              }
              description={`${b.tenantCount} tenant${b.tenantCount === 1 ? "" : "s"} · ${b.spaceCount} leasing space${b.spaceCount === 1 ? "" : "s"} · code ${b.code}`}
              actions={
                canManage ? (
                  <Button variant="outline" size="sm" onClick={() => setEditor({ kind: "building", building: b })}>
                    <Pencil className="size-4" aria-hidden />
                    Edit building
                  </Button>
                ) : undefined
              }
            />
            {b.floors.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">No floors yet.</p>
            ) : (
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">Floors of {b.name}</caption>
                <thead>
                  <tr className="border-b border-line text-left">
                    <th scope="col" className="px-5 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase">
                      Code
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase">
                      Name
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase">
                      Order
                    </th>
                    <th scope="col" className="px-5 py-2.5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {b.floors.map((f) => (
                    <tr key={f.id}>
                      <td className="px-5 py-2.5 font-semibold">{f.code}</td>
                      <td className="px-2 py-2.5">{f.name}</td>
                      <td className="px-2 py-2.5 text-muted tabular-nums">{f.sortOrder}</td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        {canManage ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditor({ kind: "floor", building: b, floor: f })}
                              aria-label={`Edit floor ${f.code} of ${b.name}`}
                              className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-foreground"
                            >
                              <Pencil className="size-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              disabled={deleting === f.id}
                              onClick={() => void deleteFloor(b, f)}
                              aria-label={`Delete floor ${f.code} of ${b.name}`}
                              className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-crimson/10 hover:text-crimson-ink disabled:opacity-50"
                            >
                              {deleting === f.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
                            </button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {canManage ? (
              <div className="border-t border-line px-5 py-3">
                <Button variant="ghost" size="sm" onClick={() => setEditor({ kind: "floor", building: b, floor: null })}>
                  <Plus className="size-4" aria-hidden />
                  Add floor
                </Button>
              </div>
            ) : null}
          </Card>
        ))}
      </div>

      {editor?.kind === "building" ? <BuildingDrawer building={editor.building} onClose={() => setEditor(null)} onSaved={() => done("Building saved.")} /> : null}
      {editor?.kind === "floor" ? (
        <FloorDrawer
          building={editor.building}
          floor={editor.floor}
          onClose={() => setEditor(null)}
          onSaved={() => done(editor.floor ? `Floor ${editor.floor.code} saved.` : "Floor added.")}
        />
      ) : null}
    </>
  );
}

// ─── Building drawer ─────────────────────────────────────────────────────────

const BUILDING_DESCRIPTIONS = [
  { key: "descriptionEn", label: "Description (English)" },
  { key: "descriptionTet", label: "Description (Tetun)" },
  { key: "descriptionPt", label: "Description (Português)" },
  { key: "descriptionId", label: "Description (Indonesia)" },
] as const;

function BuildingDrawer({ building, onClose, onSaved }: { building: BuildingDto; onClose: () => void; onSaved: () => void }) {
  const uid = useId();
  const [v, setV] = useState({
    name: building.name,
    shortName: building.shortName,
    descriptionEn: building.descriptionEn ?? "",
    descriptionTet: building.descriptionTet ?? "",
    descriptionPt: building.descriptionPt ?? "",
    descriptionId: building.descriptionId ?? "",
    sortOrder: String(building.sortOrder),
    isActive: building.isActive,
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const err = (name: string) => errors[name]?.[0] ?? null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const local: Record<string, string[]> = {};
    if (!v.name.trim()) local.name = ["Enter a name"];
    if (!v.shortName.trim()) local.shortName = ["Enter a short name"];
    if (!/^\d{1,4}$/.test(v.sortOrder.trim()) || Number(v.sortOrder) > 1000) local.sortOrder = ["Use a whole number from 0 to 1000"];
    if (Object.keys(local).length > 0) {
      setErrors(local);
      return;
    }

    // Send only what changed.
    const body: Record<string, string | number | boolean> = {};
    if (v.name.trim() !== building.name) body.name = v.name.trim();
    if (v.shortName.trim() !== building.shortName) body.shortName = v.shortName.trim();
    for (const { key } of BUILDING_DESCRIPTIONS) {
      if (v[key].trim() !== (building[key] ?? "")) body[key] = v[key].trim();
    }
    if (Number(v.sortOrder) !== building.sortOrder) body.sortOrder = Number(v.sortOrder);
    if (v.isActive !== building.isActive) body.isActive = v.isActive;
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      await adminFetch(`/api/admin/buildings/${building.id}`, { method: "PATCH", body });
      onSaved();
    } catch (error) {
      if (error instanceof AdminApiError) setErrors(error.fields);
      setFormError(errorMessage(error));
      setSaving(false);
    }
  }

  const formId = `${uid}-building`;
  return (
    <Drawer
      open
      onClose={onClose}
      title={`Edit ${building.name}`}
      description="Rename the building, change its order, or hide it from the directory filters."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {saving ? "Saving…" : "Save building"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-5">
        {formError ? <FormMessage kind="error">{formError}</FormMessage> : null}
        <Field id={`${uid}-name`} label="Name" required error={err("name")}>
          <Input id={`${uid}-name`} value={v.name} maxLength={120} aria-invalid={err("name") ? true : undefined} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </Field>
        <Field id={`${uid}-short`} label="Short name" required error={err("shortName")} hint="The tag on tenant cards, for example “Mall” or “CBD 10”.">
          <Input id={`${uid}-short`} value={v.shortName} maxLength={30} aria-invalid={err("shortName") ? true : undefined} onChange={(e) => setV({ ...v, shortName: e.target.value })} />
        </Field>
        {BUILDING_DESCRIPTIONS.map(({ key, label }) => (
          <Field key={key} id={`${uid}-${key}`} label={label} error={err(key)}>
            <Textarea id={`${uid}-${key}`} rows={3} value={v[key]} maxLength={2000} className="min-h-0" aria-invalid={err(key) ? true : undefined} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
          </Field>
        ))}
        <Field id={`${uid}-order`} label="Sort order" error={err("sortOrder")} hint="Lower numbers come first.">
          <Input id={`${uid}-order`} type="number" inputMode="numeric" min={0} max={1000} value={v.sortOrder} aria-invalid={err("sortOrder") ? true : undefined} onChange={(e) => setV({ ...v, sortOrder: e.target.value })} />
        </Field>
        <Toggle checked={v.isActive} onChange={(isActive) => setV({ ...v, isActive })} label="Active" description="Hidden buildings are not offered to visitors on the website." />
      </form>
    </Drawer>
  );
}

// ─── Floor drawer ────────────────────────────────────────────────────────────

function FloorDrawer({ building, floor, onClose, onSaved }: { building: BuildingDto; floor: FloorDto | null; onClose: () => void; onSaved: () => void }) {
  const uid = useId();
  const [v, setV] = useState({ code: floor?.code ?? "", name: floor?.name ?? "", sortOrder: String(floor?.sortOrder ?? building.floors.length) });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const err = (name: string) => errors[name]?.[0] ?? null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const local: Record<string, string[]> = {};
    if (!/^[A-Za-z0-9]{1,10}$/.test(v.code.trim())) local.code = ["1 to 10 letters or digits, for example GF or L2"];
    if (!v.name.trim()) local.name = ["Enter a name"];
    if (!/^\d{1,3}$/.test(v.sortOrder.trim()) || Number(v.sortOrder) > 100) local.sortOrder = ["Use a whole number from 0 to 100"];
    if (Object.keys(local).length > 0) {
      setErrors(local);
      return;
    }

    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      const body = { code: v.code.trim().toUpperCase(), name: v.name.trim(), sortOrder: Number(v.sortOrder) };
      if (floor) await adminFetch(`/api/admin/floors/${floor.id}`, { method: "PATCH", body });
      else await adminFetch(`/api/admin/buildings/${building.id}/floors`, { method: "POST", body });
      onSaved();
    } catch (error) {
      if (error instanceof AdminApiError) setErrors(error.fields);
      setFormError(errorMessage(error));
      setSaving(false);
    }
  }

  const formId = `${uid}-floor`;
  return (
    <Drawer
      open
      onClose={onClose}
      width="max-w-md"
      title={floor ? `Edit floor ${floor.code}` : `Add a floor to ${building.name}`}
      description={floor ? building.name : "Floors appear in the tenant form once the building is chosen."}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {saving ? "Saving…" : floor ? "Save floor" : "Add floor"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-5">
        {formError ? <FormMessage kind="error">{formError}</FormMessage> : null}
        <Field id={`${uid}-code`} label="Code" required error={err("code")} hint="Short and unique within the building: GF, L1, L2…">
          <Input id={`${uid}-code`} value={v.code} maxLength={10} autoComplete="off" aria-invalid={err("code") ? true : undefined} onChange={(e) => setV({ ...v, code: e.target.value })} />
        </Field>
        <Field id={`${uid}-name`} label="Name" required error={err("name")} hint="For example “Ground floor”.">
          <Input id={`${uid}-name`} value={v.name} maxLength={60} autoComplete="off" aria-invalid={err("name") ? true : undefined} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </Field>
        <Field id={`${uid}-order`} label="Sort order" error={err("sortOrder")} hint="Lower numbers are listed first.">
          <Input id={`${uid}-order`} type="number" inputMode="numeric" min={0} max={100} value={v.sortOrder} aria-invalid={err("sortOrder") ? true : undefined} onChange={(e) => setV({ ...v, sortOrder: e.target.value })} />
        </Field>
      </form>
    </Drawer>
  );
}

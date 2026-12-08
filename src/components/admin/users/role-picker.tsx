"use client";

import { ShieldCheck } from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import { Field, Select } from "@/components/ui/field";
import { ROLE_LABELS, ROLES } from "@/lib/rbac";
import { ROLE_DESCRIPTIONS, permissionSummary } from "./role-info";

/** What the role may do, grouped ("Tenants: view, create, edit"). */
export function PermissionSummaryList({ role }: { role: Role }) {
  const summary = permissionSummary(role);
  return (
    <div className="rounded-xl border border-line bg-background p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <ShieldCheck className="size-4 text-ocean-ink" aria-hidden />
        {ROLE_LABELS[role]} can
      </p>
      <p className="mt-1 text-sm text-muted">{ROLE_DESCRIPTIONS[role]}</p>
      {summary.everything ? (
        <p className="mt-3 text-sm font-medium">All {summary.total} permissions, with no restrictions.</p>
      ) : (
        <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
          {summary.groups.map((g) => (
            <div key={g.resource} className="flex items-baseline justify-between gap-3 border-b border-line/60 pb-1.5">
              <dt className="font-medium">{g.label}</dt>
              <dd className="text-right text-muted">{g.actions.join(", ")}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** Role dropdown plus the scope and permission summary of whichever role is selected. */
export function RolePicker({
  id,
  value,
  onChange,
  disabled,
  error,
  hint,
}: {
  id: string;
  value: Role;
  onChange: (role: Role) => void;
  disabled?: boolean;
  error?: string | null;
  hint?: string;
}) {
  return (
    <div className="space-y-3">
      <Field id={id} label="Role" required error={error} hint={hint}>
        <Select id={id} value={value} onChange={(e) => onChange(e.target.value as Role)} disabled={disabled} aria-invalid={Boolean(error)}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </Select>
      </Field>
      <PermissionSummaryList role={value} />
    </div>
  );
}

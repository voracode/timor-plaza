"use client";

import { useState } from "react";
import { DataTable, EmptyState, StatusBadge, type Column } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/lib/rbac";
import { diliMinute, type StaffRow } from "./types";
import { UserDrawer } from "./user-drawer";

/** Staff list. Clicking a name opens the drawer; the open user is looked up by id so a refresh updates it live. */
export function UsersTable({ rows, currentUserId, filtered }: { rows: StaffRow[]; currentUserId: string; filtered: boolean }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? (rows.find((r) => r.id === selectedId) ?? null) : null;

  const columns: Column<StaffRow>[] = [
    {
      key: "name",
      header: "Name",
      cell: (u) => (
        <button type="button" onClick={() => setSelectedId(u.id)} className="text-left font-semibold hover:text-ocean-ink hover:underline" aria-label={`Open ${u.name}`}>
          {u.name}
          {u.id === currentUserId ? <span className="ml-2 align-middle text-xs font-medium text-muted">(you)</span> : null}
        </button>
      ),
    },
    { key: "email", header: "E-mail", cell: (u) => <span className="text-muted">{u.email}</span>, className: "hidden lg:table-cell" },
    { key: "role", header: "Role", cell: (u) => <Badge tone={u.role === "SUPER_ADMIN" ? "crimson" : "ocean"}>{ROLE_LABELS[u.role]}</Badge> },
    { key: "2fa", header: "2FA", cell: (u) => <Badge tone={u.twoFactorEnabled ? "emerald" : "neutral"}>{u.twoFactorEnabled ? "On" : "Off"}</Badge> },
    {
      key: "last",
      header: "Last sign-in (Dili)",
      cell: (u) => (u.lastLoginAt ? <span className="tabular-nums">{diliMinute(u.lastLoginAt)}</span> : <span className="text-muted">Never</span>),
      className: "hidden md:table-cell whitespace-nowrap",
    },
    { key: "status", header: "Status", cell: (u) => <StatusBadge status={u.isActive ? "ACTIVE" : "SUSPENDED"} /> },
  ];

  return (
    <>
      <DataTable
        caption="Staff accounts"
        columns={columns}
        rows={rows}
        rowKey={(u) => u.id}
        empty={<EmptyState title={filtered ? "No staff match these filters" : "No staff accounts yet"} description={filtered ? "Try another search or clear the filters." : "Use Add staff to create the first account."} />}
      />
      {selected ? <UserDrawer key={selected.id} user={selected} currentUserId={currentUserId} onClose={() => setSelectedId(null)} /> : null}
    </>
  );
}

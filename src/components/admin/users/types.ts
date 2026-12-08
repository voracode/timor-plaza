import type { Role } from "@/generated/prisma/client";
import { formatAuditTimestamp } from "@/lib/format";

/** A staff account as the list sends it to the browser (dates as ISO strings; never any secrets). */
export interface StaffRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  twoFactorEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

/** "2026-12-08 17:05" in Dili time. Pure arithmetic, so server and browser always render the same text. */
export function diliMinute(value: string | Date | null | undefined): string {
  return value ? formatAuditTimestamp(value).slice(0, 16) : "";
}

import type { AuditAction, Role } from "@/generated/prisma/client";
import type { Json } from "./json-diff";

/** One audit entry as the list sends it to the browser. */
export interface AuditRow {
  id: string;
  action: AuditAction;
  entityType: string;
  entityId: string | null;
  actor: { id: string; name: string; email: string; role: Role } | null;
  ipAddress: string | null;
  userAgent: string | null;
  /** "2026-12-08 17:05:09 Asia/Dili" (from `formatAuditTimestamp`). */
  timeDili: string;
  /** UTC instant, ISO 8601. */
  timeUtc: string;
  before: Json | null;
  after: Json | null;
}

export const ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: "Create",
  UPDATE: "Update",
  DELETE: "Delete",
  LOGIN: "Sign in",
  LOGIN_FAILED: "Failed sign-in",
  LOGOUT: "Sign out",
  EXPORT: "Export",
  DOWNLOAD: "Download",
  STATUS_CHANGE: "Status change",
};

export const AUDIT_ACTIONS = Object.keys(ACTION_LABELS) as AuditAction[];

/** Entity types the panel writes today (the filter also keeps any type already in the URL). */
export const KNOWN_ENTITY_TYPES = [
  "Auth",
  "AuditLog",
  "Building",
  "EventPromo",
  "Floor",
  "Inquiry",
  "JobApplication",
  "JobVacancy",
  "LeasingSpace",
  "Movie",
  "NewsletterSubscriber",
  "Session",
  "Showtime",
  "SiteSetting",
  "Tenant",
  "Upload",
  "User",
] as const;

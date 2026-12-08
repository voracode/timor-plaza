import type { AuditAction } from "@/generated/prisma/client";
import { Badge } from "@/components/ui/badge";
import { ACTION_LABELS } from "./types";

const TONES: Record<AuditAction, NonNullable<React.ComponentProps<typeof Badge>["tone"]>> = {
  CREATE: "emerald",
  UPDATE: "ocean",
  DELETE: "crimson",
  LOGIN: "teal",
  LOGIN_FAILED: "crimson",
  LOGOUT: "neutral",
  EXPORT: "amber",
  DOWNLOAD: "amber",
  STATUS_CHANGE: "amber",
};

export function ActionBadge({ action }: { action: AuditAction }) {
  return <Badge tone={TONES[action]}>{ACTION_LABELS[action]}</Badge>;
}

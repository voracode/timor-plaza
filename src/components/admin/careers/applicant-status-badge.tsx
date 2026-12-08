import { Check } from "lucide-react";
import { StatusBadge } from "@/components/admin/ui";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, isApplicationStatus } from "./pipeline";

/** `StatusBadge` does not know HIRED, so give it a distinct "done" look here. */
export function ApplicantStatusBadge({ status }: { status: string }) {
  if (status === "HIRED") {
    return (
      <Badge tone="emerald" className="ring-1 ring-emerald/40">
        <Check className="size-3" aria-hidden />
        Hired
      </Badge>
    );
  }
  return <StatusBadge status={status} label={isApplicationStatus(status) ? STATUS_LABELS[status] : undefined} />;
}

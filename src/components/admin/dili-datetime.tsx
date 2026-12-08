"use client";

import { Input } from "@/components/ui/field";
import { parseDiliLocalInput, toDiliLocalInput } from "@/lib/format";

/** ISO instant → the "YYYY-MM-DDTHH:mm" string a datetime-local input shows, in Dili time. */
export const isoToDiliInput = (iso: string | null | undefined): string => (iso ? toDiliLocalInput(new Date(iso)) : "");

/** Dili wall-clock input → ISO instant (UTC) for the API, or null when empty/invalid. */
export const diliInputToIso = (value: string): string | null => parseDiliLocalInput(value)?.toISOString() ?? null;

/**
 * Date-and-time field that always means **Asia/Dili (UTC+9)**, whatever the editor's own
 * time zone is. `value`/`onChange` use the datetime-local string; convert with the helpers above.
 */
export function DiliDateTimeInput({ id, value, onChange, invalid, required }: { id: string; value: string; onChange: (value: string) => void; invalid?: boolean; required?: boolean }) {
  return (
    <div>
      <Input id={id} type="datetime-local" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} required={required} aria-describedby={`${id}-tz`} />
      <p id={`${id}-tz`} className="mt-1 text-xs text-muted">
        Dili time (UTC+9)
      </p>
    </div>
  );
}

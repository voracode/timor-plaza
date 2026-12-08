/** Small client-side checks that mirror `SETTING_SCHEMAS`, for instant per-field feedback. The server stays the authority. */

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** Required single-line text of at most `max` characters; returns the error or null. */
export function requiredLine(value: string, max: number, label = "This field"): string | null {
  const v = value.trim();
  if (!v) return `${label} is required`;
  if (v.length > max) return `Use at most ${max} characters`;
  return null;
}

export function optionalLine(value: string, max: number): string | null {
  return value.trim().length > max ? `Use at most ${max} characters` : null;
}

/** "" → null (no value), a number in range → number, anything else → an error message. */
export function parseCoordinate(value: string, min: number, max: number, label: string): { value: number | null; error: string | null } {
  const v = value.trim();
  if (!v) return { value: null, error: null };
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return { value: null, error: `${label} must be a number between ${min} and ${max}` };
  return { value: n, error: null };
}

export const stripAt = (value: string) => value.trim().replace(/^@+/, "");

/** Same rule as the hero schema: an uploaded file path or an https URL, never javascript:/data:. */
export const isSafeUrl = (value: string) => value.length <= 500 && (value.startsWith("/api/files/public/") || value.startsWith("/assets/") || /^https:\/\/[^\s]+$/i.test(value));

export const isSlug = (value: string) => value.length > 0 && value.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

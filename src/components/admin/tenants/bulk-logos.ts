/**
 * Pure helpers for the bulk logo import page (the endpoint is POST /api/admin/tenants/logos/bulk:
 * multipart `files` parts, images and/or .zip archives, matched to tenants by file name).
 */

/** The API accepts up to 60 MB and 250 files per request; stay safely under both. */
export const BATCH_MAX_BYTES = 40 * 1024 * 1024;
export const BATCH_MAX_FILES = 100;

const IMAGE_EXTENSIONS = ["svg", "png", "webp", "jpg", "jpeg"] as const;

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

export function isZip(name: string): boolean {
  return fileExtension(name) === "zip";
}

/** Images the logo validator allows, or a ZIP of them. Anything else is refused before uploading. */
export function isAcceptedLogoFile(name: string): boolean {
  const ext = fileExtension(name);
  return ext === "zip" || (IMAGE_EXTENSIONS as readonly string[]).includes(ext);
}

/** Group items into consecutive batches, each within the byte and count limits (an oversize item gets its own). */
export function chunkBySize<T extends { size: number }>(items: readonly T[], maxBytes = BATCH_MAX_BYTES, maxCount = BATCH_MAX_FILES): T[][] {
  const batches: T[][] = [];
  let current: T[] = [];
  let bytes = 0;
  for (const item of items) {
    if (current.length > 0 && (bytes + item.size > maxBytes || current.length >= maxCount)) {
      batches.push(current);
      current = [];
      bytes = 0;
    }
    current.push(item);
    bytes += item.size;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

export type ResultStatus = "replaced" | "unmatched" | "rejected";

/** The API reports every skip as `{ file, reason }`; "no tenant with this slug" means unmatched, the rest are rejections. */
export function classifySkip(reason: string): Exclude<ResultStatus, "replaced"> {
  return /no tenant/i.test(reason) ? "unmatched" : "rejected";
}

export interface BulkReport {
  updated: { file: string; tenant: string; slug: string; url: string }[];
  skipped: { file: string; reason: string }[];
}

export interface ResultRow {
  key: string;
  file: string;
  status: ResultStatus;
  tenant?: string;
  slug?: string;
  url?: string;
  reason?: string;
}

export function rowsFromReport(report: BulkReport, batch: number): ResultRow[] {
  return [
    ...report.updated.map((u, i) => ({ key: `${batch}-u-${i}`, file: u.file, status: "replaced" as const, tenant: u.tenant, slug: u.slug, url: u.url })),
    ...report.skipped.map((s, i) => ({ key: `${batch}-s-${i}`, file: s.file, status: classifySkip(s.reason), reason: s.reason })),
  ];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

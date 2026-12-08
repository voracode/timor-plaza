import { unzipSync } from "fflate";

/**
 * Safe extraction of an uploaded ZIP of logos. Archives come from staff but are
 * still untrusted input, so extraction is bounded: entry count, per-file size
 * and total uncompressed size (zip-bomb protection) are all capped, and only
 * file names (never paths) survive.
 */

export interface ZipLimits {
  maxEntries: number;
  maxEntryBytes: number;
  maxTotalBytes: number;
}

export const DEFAULT_ZIP_LIMITS: ZipLimits = {
  maxEntries: 200,
  maxEntryBytes: 5 * 1024 * 1024,
  maxTotalBytes: 100 * 1024 * 1024,
};

export interface ZipEntry {
  /** File name only, e.g. "burger-king.svg". */
  name: string;
  data: Uint8Array;
}

export interface ZipResult {
  entries: ZipEntry[];
  skipped: { name: string; reason: string }[];
}

export class ZipLimitError extends Error {}

const baseName = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? "";

export function readLogoZip(bytes: Uint8Array, limits: ZipLimits = DEFAULT_ZIP_LIMITS): ZipResult {
  const skipped: ZipResult["skipped"] = [];
  let seen = 0;
  let declaredTotal = 0;

  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      // Runs BEFORE a file is inflated, so oversized entries are never decompressed.
      filter: (file) => {
        seen++;
        if (seen > limits.maxEntries) throw new ZipLimitError(`Archive has more than ${limits.maxEntries} files`);

        const name = baseName(file.name);
        if (file.name.endsWith("/") || !name) return false; // directory
        if (file.name.startsWith("__MACOSX/") || name.startsWith(".")) {
          skipped.push({ name: file.name, reason: "system/hidden file" });
          return false;
        }
        if (file.originalSize > limits.maxEntryBytes) {
          skipped.push({ name, reason: "file is larger than the allowed size" });
          return false;
        }
        declaredTotal += file.originalSize;
        if (declaredTotal > limits.maxTotalBytes) throw new ZipLimitError("Archive is too large when extracted");
        return true;
      },
    });
  } catch (error) {
    if (error instanceof ZipLimitError) throw error;
    throw new ZipLimitError("The file is not a valid ZIP archive");
  }

  const entries: ZipEntry[] = [];
  let actualTotal = 0;
  for (const [path, data] of Object.entries(files)) {
    const name = baseName(path);
    // Never trust declared sizes: re-check what was really produced.
    if (data.length > limits.maxEntryBytes) {
      skipped.push({ name, reason: "file is larger than the allowed size" });
      continue;
    }
    actualTotal += data.length;
    if (actualTotal > limits.maxTotalBytes) throw new ZipLimitError("Archive is too large when extracted");
    entries.push({ name, data });
  }
  return { entries, skipped };
}

import { fileTypeFromBuffer } from "file-type";
import { Errors } from "@/lib/http/errors";
import { cleanLine } from "@/lib/sanitize";
import { CONTENT_TYPES } from "@/lib/storage/types";

/**
 * Upload validation. NEVER trust what the client says about a file:
 *   1. size is checked against a hard cap,
 *   2. the claimed extension must be on the allow-list for this upload kind,
 *   3. the REAL type is sniffed from the file's magic bytes,
 *   4. sniffed type, claimed extension and claimed MIME must all agree,
 *   5. SVG (text, can carry script) and PDF get an extra content scan.
 * The stored extension/content-type always come from the sniffed type.
 */

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

export type UploadKind = "logo" | "image" | "resume" | "floorplan";

interface KindRule {
  maxBytes: number;
  /** Sniffed MIME → stored extension. */
  types: Readonly<Record<string, string>>;
  /** Extensions a client may claim (jpeg/jpg are interchangeable). */
  claimed: readonly string[];
}

const RASTER = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;

const RULES: Readonly<Record<UploadKind, KindRule>> = {
  // Tenant logos may be vector.
  logo: {
    maxBytes: IMAGE_MAX_BYTES,
    types: { ...RASTER, "image/svg+xml": "svg" },
    claimed: ["svg", "png", "webp", "jpg", "jpeg"],
  },
  // Posters, banners, gallery photos: raster only (no SVG), AVIF allowed.
  image: {
    maxBytes: IMAGE_MAX_BYTES,
    types: { ...RASTER, "image/avif": "avif" },
    claimed: ["png", "webp", "jpg", "jpeg", "avif"],
  },
  resume: {
    maxBytes: DOCUMENT_MAX_BYTES,
    types: {
      "application/pdf": "pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    },
    claimed: ["pdf", "docx"],
  },
  floorplan: {
    maxBytes: DOCUMENT_MAX_BYTES,
    types: { "application/pdf": "pdf" },
    claimed: ["pdf"],
  },
};

export interface ValidatedUpload {
  buffer: Buffer;
  /** Extension derived from the sniffed type (no dot). */
  ext: string;
  /** Content-Type derived from the sniffed type. */
  contentType: string;
  size: number;
  /** Display-safe original filename (never used for storage paths). */
  originalName: string;
}

export function maxBytesFor(kind: UploadKind): number {
  return RULES[kind].maxBytes;
}

/** Strip any path, control characters and odd punctuation from a client filename. */
export function safeOriginalName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = cleanLine(base).replace(/[<>:"|?*]/g, "_").slice(0, 120);
  return cleaned || "file";
}

function claimedExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

const canonicalExt = (ext: string) => (ext === "jpeg" ? "jpg" : ext);

// ─── SVG ─────────────────────────────────────────────────────────────────────

const SVG_START = /^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE\s+svg[^>[]*>\s*)?<svg[\s>]/i;

const SVG_FORBIDDEN: readonly [RegExp, string][] = [
  [/<\s*script/i, "scripts are not allowed"],
  [/<\s*foreignObject/i, "foreignObject is not allowed"],
  [/<\s*(iframe|embed|object|audio|video|link|meta|base|animate|set)\b/i, "embedded/active elements are not allowed"],
  [/\son[a-z]+\s*=/i, "event handler attributes are not allowed"],
  [/javascript\s*:/i, "javascript: URLs are not allowed"],
  [/<!ENTITY/i, "entity declarations are not allowed"],
  [/<!DOCTYPE[^>]*\[/i, "DOCTYPE internal subsets are not allowed"],
  // Only same-document fragment references (#id) are allowed in href/xlink:href.
  [/(?:xlink:)?href\s*=\s*["']?\s*(?!#)[^"'\s>]/i, "external references are not allowed"],
  [/url\(\s*["']?\s*(?!#)(?:https?:|data:|\/\/)/i, "external url() references are not allowed"],
  [/@import/i, "@import is not allowed"],
];

export function assertSafeSvg(buffer: Buffer): void {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw Errors.unsupportedMediaType("SVG must be valid UTF-8 text");
  }
  if (!SVG_START.test(text)) throw Errors.unsupportedMediaType("File is not a valid SVG image");
  for (const [pattern, reason] of SVG_FORBIDDEN) {
    if (pattern.test(text)) throw Errors.unsupportedMediaType(`Unsafe SVG: ${reason}`);
  }
}

// ─── PDF ─────────────────────────────────────────────────────────────────────

/**
 * Best-effort scan for active content. It cannot see inside compressed object
 * streams, so it is defence in depth — résumés are only ever downloaded as
 * attachments by staff, never rendered in the site.
 */
const PDF_ACTIVE = /\/(?:JavaScript|JS|Launch|EmbeddedFile)(?![A-Za-z0-9])/;

export function assertSafePdf(buffer: Buffer): void {
  if (buffer.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw Errors.unsupportedMediaType("File is not a valid PDF");
  }
  if (PDF_ACTIVE.test(buffer.toString("latin1"))) {
    throw Errors.unsupportedMediaType("PDFs with scripts or embedded files are not accepted");
  }
}

// ─── Entry point ─────────────────────────────────────────────────────────────

/** Minimal shape so both DOM `File` and test doubles work. */
export interface UploadLike {
  name: string;
  type: string;
  size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export async function validateUpload(file: UploadLike, kind: UploadKind): Promise<ValidatedUpload> {
  const rule = RULES[kind];

  if (file.size === 0) throw Errors.badRequest("The uploaded file is empty");
  if (file.size > rule.maxBytes) throw Errors.payloadTooLarge(rule.maxBytes);

  const claimed = claimedExtension(file.name);
  if (!rule.claimed.includes(claimed)) {
    throw Errors.unsupportedMediaType(
      `File type .${claimed || "?"} is not allowed. Allowed: ${rule.claimed.map((e) => `.${e}`).join(", ")}`,
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length > rule.maxBytes) throw Errors.payloadTooLarge(rule.maxBytes);

  let mime: string;
  if (claimed === "svg") {
    // SVG is text, so there are no magic bytes to sniff: validate its content instead.
    assertSafeSvg(buffer);
    mime = "image/svg+xml";
  } else {
    const sniffed = await fileTypeFromBuffer(buffer);
    if (!sniffed) throw Errors.unsupportedMediaType("Unrecognised or corrupt file");
    mime = sniffed.mime;
  }

  const ext = rule.types[mime];
  if (!ext) throw Errors.unsupportedMediaType(`Files of type ${mime} are not allowed here`);

  // Extension must match the real content (a .png that is really a PDF is rejected).
  if (canonicalExt(claimed) !== ext) {
    throw Errors.unsupportedMediaType("File extension does not match its content");
  }
  // A declared MIME, when present, must match too (browsers always send one).
  const declared = file.type.toLowerCase().split(";")[0]?.trim() ?? "";
  if (declared && declared !== "application/octet-stream" && declared !== mime) {
    throw Errors.unsupportedMediaType("Declared content type does not match the file content");
  }

  if (ext === "pdf") assertSafePdf(buffer);

  return {
    buffer,
    ext,
    contentType: CONTENT_TYPES[ext] ?? mime,
    size: buffer.length,
    originalName: safeOriginalName(file.name),
  };
}

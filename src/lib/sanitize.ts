import sanitizeHtml from "sanitize-html";

/**
 * Input hygiene. React escapes text on render, so the main goals here are:
 *  - strip control characters and normalise Unicode before anything is stored,
 *  - keep user text from being able to inject HTML into emails / Telegram,
 *  - allow only a tiny, safe HTML subset for CMS rich-text fields.
 */

// C0/C1 control chars except TAB (\t), LF (\n), CR (\r).
 
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
// Zero-width & bidi override characters used for spoofing.
const INVISIBLE_CHARS = new RegExp("[\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u2064\\uFEFF]", "g");

/** Single-line text: no control chars, newlines collapsed, whitespace squeezed. */
export function cleanLine(input: string): string {
  return input
    .normalize("NFC")
    .replace(CONTROL_CHARS, "")
    .replace(INVISIBLE_CHARS, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Multi-line plain text: keeps paragraph breaks, trims excess blank lines. */
export function cleanMultiline(input: string): string {
  return input
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_CHARS, "")
    .replace(INVISIBLE_CHARS, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Remove every HTML tag, leaving plain text. */
export function stripHtml(input: string): string {
  return sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} });
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escape text for safe interpolation into an HTML email body. */
export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);
}

const RICH_TEXT_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "strong", "b", "em", "i", "u", "s",
    "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "hr", "a",
  ],
  allowedAttributes: { a: ["href", "title", "target", "rel"] },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  transformTags: {
    // External links never get access to window.opener or the referrer.
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, rel: "noopener noreferrer nofollow", target: "_blank" },
    }),
  },
};

/** CMS rich text → safe HTML (scripts, styles, event handlers, iframes… removed). */
export function sanitizeRichText(html: string): string {
  return sanitizeHtml(html.normalize("NFC").replace(CONTROL_CHARS, ""), RICH_TEXT_OPTIONS).trim();
}

/** Lower-cased, trimmed e-mail address (validation happens in Zod). */
export function normalizeEmail(email: string): string {
  return cleanLine(email).toLowerCase();
}

/** Build a safe `ILIKE` pattern from user input (escapes % _ \). */
export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (c) => `\\${c}`);
}

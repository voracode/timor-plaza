/**
 * CSV for admin exports (audit logs, newsletter subscribers).
 *
 * Besides RFC 4180 quoting this defuses "formula injection": a cell that starts
 * with = + - @ (or a tab / carriage return) is executed as a formula by Excel
 * and Google Sheets. Visitors control some of these values (names, messages,
 * user agents), so such cells are prefixed with an apostrophe.
 */

const FORMULA_START = /^[=+\-@\t\r]/;

// Built with fromCharCode so an editor or formatter can never strip the invisible BOM.
const BOM = String.fromCharCode(0xfeff);

export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: readonly string[], rows: readonly (readonly unknown[])[]): string {
  const lines = [header.map(csvCell).join(",")];
  for (const row of rows) lines.push(row.map(csvCell).join(","));
  // BOM so Excel opens UTF-8 (Tetun/Portuguese accents) correctly; CRLF per RFC 4180.
  return `${BOM}${lines.join("\r\n")}\r\n`;
}

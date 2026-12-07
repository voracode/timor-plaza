/**
 * URL-safe ASCII slug. Strips diacritics ("Wärtsilä" → "wartsila"), turns
 * "&" into "and", and collapses everything else to single hyphens.
 */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

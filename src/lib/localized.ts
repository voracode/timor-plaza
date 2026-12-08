/**
 * Content tables keep one column per language (`titleEn`, `titleTet`, `titlePt`,
 * `titleId`). English is the source of truth; any other language falls back to
 * it when the translation has not been written yet.
 */
export interface LocalizedFields {
  En?: string | null;
  Tet?: string | null;
  Pt?: string | null;
  Id?: string | null;
}

const SUFFIX = { en: "En", tet: "Tet", pt: "Pt", id: "Id" } as const;

export function pickLocalized(locale: string, fields: LocalizedFields): string | null {
  const suffix = SUFFIX[locale as keyof typeof SUFFIX] ?? "En";
  return fields[suffix]?.trim() || fields.En?.trim() || null;
}

/**
 * Collect `<base>En/Tet/Pt/Id` columns from a row:
 *   localize("title", row, "pt")  →  row.titlePt ?? row.titleEn
 */
export function localize(base: string, row: Record<string, unknown>, locale: string): string | null {
  const read = (suffix: keyof LocalizedFields) => {
    const v = row[`${base}${suffix}`];
    return typeof v === "string" ? v : null;
  };
  return pickLocalized(locale, { En: read("En"), Tet: read("Tet"), Pt: read("Pt"), Id: read("Id") });
}

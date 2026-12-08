// U+2028 / U+2029 are valid in JSON but end a line in older JavaScript parsers. Built from code
// points (not written literally) so no editor or formatter can turn them into real line breaks.
const LINE_SEPARATOR = String.fromCharCode(0x2028);
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029);

/** Serialise for embedding in a <script> tag: `<` can never close the tag early. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(LINE_SEPARATOR, "\\u2028")
    .replaceAll(PARAGRAPH_SEPARATOR, "\\u2029");
}

/**
 * Structured data for search engines. A value like "</script><script>…" in a
 * tenant name stays inert text inside the JSON.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}

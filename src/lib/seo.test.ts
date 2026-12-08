import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { languageAlternates, pageMetadata } from "./seo";

describe("languageAlternates", () => {
  it("lists every language plus x-default", () => {
    assert.deepEqual(languageAlternates("/stores"), {
      en: "/en/stores",
      tet: "/tet/stores",
      pt: "/pt/stores",
      id: "/id/stores",
      "x-default": "/en/stores",
    });
  });

  it("handles the home page", () => {
    assert.equal(languageAlternates("/")["pt"], "/pt");
    assert.equal(languageAlternates("/")["x-default"], "/en");
  });
});

describe("pageMetadata", () => {
  it("builds canonical, hreflang and Open Graph", () => {
    const m = pageMetadata({ locale: "pt", path: "/careers/centre-manager", title: "Centre Manager", description: "  A   role\n here " });
    assert.equal(m.alternates?.canonical, "/pt/careers/centre-manager");
    assert.equal(m.description, "A role here");
    assert.equal(m.openGraph?.locale, "pt_PT");
    assert.equal((m.alternates?.languages as Record<string, string>)["id"], "/id/careers/centre-manager");
    assert.equal(m.robots, undefined);
  });

  it("supports an absolute title that bypasses the template", () => {
    const m = pageMetadata({ locale: "en", path: "/", title: { absolute: "Timor Plaza — Dili Central" } });
    assert.deepEqual(m.title, { absolute: "Timor Plaza — Dili Central" });
    assert.equal(m.openGraph?.title, "Timor Plaza — Dili Central");
  });

  it("can mark filtered views noindex but still followable", () => {
    const m = pageMetadata({ locale: "en", path: "/stores", title: "Stores", noindex: true });
    assert.deepEqual(m.robots, { index: false, follow: true });
  });

  it("caps long descriptions", () => {
    const m = pageMetadata({ locale: "en", path: "/", title: "x", description: "a".repeat(500) });
    assert.equal(m.description?.length, 200);
  });
});

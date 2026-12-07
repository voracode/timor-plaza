import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as lucide from "lucide-react";
import { parseHm } from "../../src/lib/format";
import {
  allTenants,
  buildings,
  categories,
  corporateTenants,
  events,
  retailTenants,
  vacancies,
  vacancySlug,
} from "./index";

const MANDATORY_CORPORATE = [
  "Bank BRI", "Abreu Advogados", "AGL", "Tivan Pty Ltd", "ANZ Bank", "BNCTL",
  "C.E. King & Co.", "De Castro Public Accountant", "Embassy of Brunei Darussalam",
  "Embassy of India", "Embassy of the Republic of Singapore", "Finder Energy",
  "FreeBalance", "Global Drilling", "GX", "Heineken Timor, S.A.", "IHH Healthcare",
  "INPEX Australia", "Island Explorer", "Island Spirit Cosmetics", "JP",
  "JLA Advogados & Consultores, Lda.", "Kacific Broadband Satellites", "KOICA", "LSCS",
  "MDS Legal", "Millennium Challenge Account Timor-Leste (MCA-TL)", "Miranda & Associados",
  "NWTL (New World Timor-Leste)", "PALM", "Pelican Paradise Holdings", "Pinnacle", "Santos",
  "SLB (Schlumberger)", "Sentinel Security Services", "Moris Rasik", "TSC", "Telkomcel",
  "Timor GAP E.P.", "Timor Resources Pty Ltd", "Timor Telecom", "Voice of America (VOA)",
  "Viettel Timor-Leste (Telemor)", "Wärtsilä",
];

const MANDATORY_RETAIL = [
  "Burger King", "Chatime", "Nike", "OPPO", "NWTL (New World Timor-Leste)", "FMCC",
  "ANZ Bank", "BNCTL", "BNU / CGD", "Bank Mandiri", "Telkomcel", "Timor Telecom",
  "Telemor", "Angel Tattoo", "Aurora", "Kosh", "Yomi", "Timor Plaza Hotel & Restaurant",
  "Timor Plaza Food Court", "Timor Plaza Cinema",
];

describe("seed data", () => {
  it("has all 44 corporate & diplomatic tenants", () => {
    assert.equal(corporateTenants.length, 44);
    assert.deepEqual(corporateTenants.map((t) => t.name), MANDATORY_CORPORATE);
  });

  it("has every confirmed retail / dining brand", () => {
    const names = retailTenants.map((t) => t.name);
    for (const name of MANDATORY_RETAIL) assert.ok(names.includes(name), `missing ${name}`);
  });

  it("classifies embassies as EMBASSY", () => {
    const embassies = corporateTenants.filter((t) => t.tenantType === "EMBASSY").map((t) => t.name);
    assert.equal(embassies.length, 3);
    assert.ok(embassies.every((n) => n.startsWith("Embassy of")));
  });

  it("has globally unique tenant slugs made of [a-z0-9-]", () => {
    const slugs = allTenants.map((t) => t.slug);
    assert.equal(new Set(slugs).size, slugs.length, "duplicate tenant slug");
    for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it("references only existing categories", () => {
    const keys = new Set(categories.map((c) => `${c.kind}:${c.slug}`));
    assert.equal(keys.size, categories.length, "duplicate category");
    for (const t of allTenants) {
      assert.ok(keys.has(`${t.categoryKind}:${t.categorySlug}`), `${t.name} → ${t.categorySlug}`);
    }
  });

  it("translates every category into all four languages", () => {
    for (const c of categories) {
      for (const v of [c.nameEn, c.nameTet, c.namePt, c.nameId]) assert.ok(v.trim().length > 0, c.slug);
    }
  });

  it("only uses lucide icons that exist", () => {
    const known = lucide as unknown as Record<string, unknown>;
    for (const c of categories) assert.ok(known[c.iconKey], `lucide-react has no icon "${c.iconKey}"`);
  });

  it("covers all 12 job departments and every vacancy points at one", () => {
    const departments = new Set(
      categories.filter((c) => c.kind === "JOB_DEPARTMENT").map((c) => c.slug),
    );
    assert.equal(departments.size, 12);
    for (const v of vacancies) assert.ok(departments.has(v.departmentSlug), v.title);
    // every department has at least one vacancy
    for (const d of departments) assert.ok(vacancies.some((v) => v.departmentSlug === d), d);
    const slugs = vacancies.map(vacancySlug);
    assert.equal(new Set(slugs).size, slugs.length, "duplicate vacancy slug");
  });

  it("flags the Mandarin-required roles and the Hera project role", () => {
    const mandarin = vacancies.filter((v) => v.mandarinRequired).map((v) => v.title);
    assert.deepEqual(mandarin.sort(), ["Executive Assistant", "Guest Relations Officer"]);
    assert.equal(vacancies.find((v) => v.title === "Project Coordinator")?.location, "HERA");
  });

  it("has valid recurring-event rules in Dili time", () => {
    const market = events.find((e) => e.slug === "saturday-night-market")!;
    assert.deepEqual(market.recurrenceJson, { days: [6], start: "17:00", end: "22:00" });
    const live = events.find((e) => e.slug === "timor-plaza-mall-livestream")!;
    assert.deepEqual(live.recurrenceJson, { days: [5], start: "17:00" });
    for (const e of events.filter((e) => e.recurrenceJson)) {
      parseHm(e.recurrenceJson!.start);
      if (e.recurrenceJson!.end) parseHm(e.recurrenceJson!.end);
    }
  });

  it("stores the spend campaign threshold in USD and never ships it pre-published", () => {
    const promo = events.find((e) => e.slug === "shop-and-spend-10-redeem")!;
    assert.equal(promo.minSpendUsd, "10.00");
    assert.equal(promo.status, "DRAFT");
  });

  it("only seeds floors that are known", () => {
    const mall = buildings.find((b) => b.code === "TIMOR_PLAZA_MALL")!;
    assert.deepEqual(mall.floors.map((f) => f.code), ["GF", "L1", "L2"]);
    assert.equal(new Set(buildings.map((b) => b.code)).size, buildings.length);
  });
});

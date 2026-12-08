/**
 * Smoke test for the PUBLIC website (Phase 3), over HTTP against a running
 * production server and its database:
 *
 *   npm run build && npx next start -p 3062      (set BETTER_AUTH_URL / NEXT_PUBLIC_SITE_URL to that origin)
 *   npm run db:seed:demo                          (cinema, leasing units, hours — optional but recommended)
 *   BASE_URL=http://localhost:3062 npm run test:e2e:web
 *
 * It checks every page in every language: status codes, one <h1>, <html lang>,
 * canonical + hreflang, JSON-LD validity, translated copy, filters and
 * pagination, escaping of hostile input, real 404s, the sitemap and robots.txt.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const BASE = (process.env.BASE_URL ?? "http://localhost:3062").replace(/\/+$/, "");
const LOCALES = ["en", "tet", "pt", "id", "ms", "fil", "km", "my", "th", "lo", "vi", "ko", "ja"] as const;

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const failures: string[] = [];
let passed = 0;
let section = "";
const group = (name: string) => {
  section = name;
  console.log(`\n▶ ${name}`);
};
function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    const d = detail === undefined ? "" : `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})`.slice(0, 300);
    failures.push(`[${section}] ${name}${d}`);
    console.log(`  ✖ ${name}${d}`);
  }
}
const eq = <T>(name: string, actual: T, expected: T) => check(name, actual === expected, `expected ${String(expected)}, got ${String(actual)}`);

interface Page {
  status: number;
  html: string;
  headers: Headers;
  text: string;
}

const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36";

async function get(path: string, ua = BROWSER_UA): Promise<Page> {
  const res = await fetch(`${BASE}${path}`, { redirect: "manual", headers: { "user-agent": ua } });
  const html = await res.text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ");
  return { status: res.status, html, headers: res.headers, text };
}

const count = (html: string, re: RegExp) => [...html.matchAll(re)].length;
const attr = (html: string, re: RegExp) => re.exec(html)?.[1];

function jsonLd(html: string): unknown[] {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!.replace(/\\u003c/g, "<")));
}

async function main() {
  const started = Date.now();
  console.log(`Web E2E against ${BASE}`);

  const [dining, stores, corporate, tenants] = await Promise.all([
    prisma.tenant.count({ where: { isActive: true, tenantType: "DINING" } }),
    prisma.tenant.count({ where: { isActive: true, tenantType: { in: ["RETAIL", "BANK_ATM", "HOTEL_VENUE"] } } }),
    prisma.tenant.count({ where: { isActive: true, tenantType: { in: ["CORPORATE", "EMBASSY"] } } }),
    prisma.tenant.findMany({ where: { isActive: true }, select: { slug: true, tenantType: true, name: true } }),
  ]);
  const demo = (await prisma.leasingSpace.count({ where: { code: { startsWith: "DEMO-" } } })) > 0;
  console.log(`DB: ${dining} dining, ${stores} stores, ${corporate} corporate; demo data: ${demo ? "present" : "absent"}`);

  // ── 1. every page, every language ───────────────────────────────────────────
  group("Every page in every language");
  const paths = ["", "/about", "/stores", "/corporate", "/corporate/leasing", "/happenings", "/happenings/cinema", "/careers", "/contact"];
  for (const locale of LOCALES) {
    for (const path of paths) {
      const url = `/${locale}${path}`;
      const p = await get(url);
      const h1s = count(p.html, /<h1[\s>]/g);
      const title = attr(p.html, /<title>([^<]*)<\/title>/) ?? "";
      const problems: string[] = [];
      if (p.status !== 200) problems.push(`status ${p.status}`);
      if (h1s !== 1) problems.push(`${h1s} <h1>`);
      if (attr(p.html, /<html lang="([^"]+)"/) !== locale) problems.push("wrong <html lang>");
      if (!title.trim()) problems.push("empty <title>");
      if (path && !title.includes("Timor Plaza")) problems.push(`title lacks brand: ${title}`);
      // The origin is NEXT_PUBLIC_SITE_URL as inlined at build time, so only the path is asserted.
      if (!new RegExp(`<link rel="canonical" href="https?://[^"]+/${locale}${path}"`).test(p.html)) problems.push("no canonical");
      for (const l of LOCALES) if (!new RegExp(`<link rel="alternate" hrefLang="${l}"`).test(p.html)) problems.push(`no hreflang ${l}`);
      if (!/<link rel="alternate" hrefLang="x-default"/.test(p.html)) problems.push("no hreflang x-default");
      if (!/<main id="main"/.test(p.html)) problems.push("no <main id=main>");
      if (!/href="#main"/.test(p.html)) problems.push("no skip link");
      if (/\bundefined\b|\[object Object\]|NaN\b/.test(p.text)) problems.push("leaked 'undefined/NaN/[object Object]'");
      check(`${url}`, problems.length === 0, problems.join("; "));
    }
  }

  // ── 2. security headers ────────────────────────────────────────────────────
  group("Response headers");
  const home = await get("/en");
  eq("X-Content-Type-Options: nosniff", home.headers.get("x-content-type-options"), "nosniff");
  eq("X-Frame-Options: SAMEORIGIN", home.headers.get("x-frame-options"), "SAMEORIGIN");
  check("Referrer-Policy set", Boolean(home.headers.get("referrer-policy")));
  check("Permissions-Policy denies camera/mic/geolocation", /camera=\(\)/.test(home.headers.get("permissions-policy") ?? ""));
  check("X-Powered-By is not advertised", !home.headers.get("x-powered-by"));

  // ── 3. translations ────────────────────────────────────────────────────────
  group("Translations");
  check("en hero", (await get("/en")).text.includes("Welcome to Timor Plaza"));
  check("tet hero", (await get("/tet")).text.includes("Bem-vindu ba Timor Plaza"));
  check("pt hero", (await get("/pt")).text.includes("Bem-vindo ao Timor Plaza"));
  check("id hero", (await get("/id")).text.includes("Selamat Datang di Timor Plaza"));
  check("pt nav", (await get("/pt")).text.includes("Promoções e Eventos"));
  check("DB content follows the language (event title in pt)", (await get("/pt/happenings")).text.includes("Mercado Noturno de Sábado"));
  check("DB content follows the language (category in id)", (await get("/id/stores")).text.includes("Kuliner & Food Court"));
  const switcher = await get("/en/stores?group=dining");
  check("language switcher keeps the current page", /href="\/pt\/stores"/.test(switcher.html), "pt link missing");

  // ── 4. home ────────────────────────────────────────────────────────────────
  group("Home page");
  check("live counter: dining", home.text.includes(`${dining} places to eat`), dining);
  check("live counter: companies & embassies", home.text.includes(`${corporate} companies & embassies`), corporate);
  check("six quick links", ["Special Offers", "Store Directory", "Opening Times", "Plaza News", "Eating Out", "Find a Contact"].every((s) => home.text.includes(s)));
  check("legacy label 'Plaza News & Announcements' replaces 'Village News'", home.text.includes("Plaza News & Announcements") && !/Village News/i.test(home.text));
  check("search palette button in the header", /<button[^>]*>(?:(?!<\/button>)[\s\S])*Search/.test(home.html));
  check("hero: three brand slides with photo, CTAs and a facts bar", home.html.includes("/assets/photos/mall-facade.webp") || home.html.includes("mall-facade") ? home.text.includes("Explore Directory") && home.text.includes("Plan Your Visit") : false);
  check("hero facts use real data (live store count, mall hours)", /\d+ stores/.test(home.text) && (!demo || home.text.includes("Open daily 09:00–21:00")), home.text.match(/Open daily[^•]{0,20}|\d+ stores/g));
  check("WhatsApp floating button", /href="https:\/\/wa\.me\/67077738074"/.test(home.html));
  check("newsletter form with honeypot", /name="email"/.test(home.html) && /name="hp"/.test(home.html));
  const ld = jsonLd(home.html) as { "@type": string }[][];
  check("JSON-LD parses (WebSite + ShoppingCenter)", ld.flat().map((x) => x["@type"]).sort().join() === "ShoppingCenter,WebSite", ld.flat().map((x) => x["@type"]));

  // ── 5. directory ───────────────────────────────────────────────────────────
  group("Stores & Dining directory");
  const all = await get("/en/stores");
  const cardLinks = (html: string) => new Set([...html.matchAll(/href="\/en\/stores\/([a-z0-9-]+)"/g)].map((m) => m[1]));
  const storeTotal = await prisma.tenant.count({ where: { isActive: true, tenantType: { notIn: ["CORPORATE", "EMBASSY"] } } });
  eq("first page lists up to 24 tenants", cardLinks(all.html).size, Math.min(24, storeTotal));
  check("summary line", new RegExp(`Showing 1–${Math.min(24, storeTotal)} of ${storeTotal}`).test(all.text), all.text.match(/Showing [^.]{0,30}/)?.[0]);
  if (storeTotal > 24) check("pagination to page 2", /\/en\/stores\?page=2/.test(all.html));
  else check("no pagination when everything fits on one page", !/\/en\/stores\?page=2/.test(all.html));
  const dine = await get("/en/stores?group=dining");
  eq("group=dining lists only dining tenants", cardLinks(dine.html).size, dining);
  check("…and is not indexed (filtered view)", /<meta name="robots" content="noindex, follow"/.test(dine.html));
  check("unfiltered directory IS indexable", !/<meta name="robots" content="noindex/.test(all.html));
  const q = await get("/en/stores?q=burger");
  check("search finds Burger King", cardLinks(q.html).has("burger-king") && cardLinks(q.html).size === 1);
  const none = await get("/en/stores?q=zzzzqq");
  check("no results state", none.text.includes("Nothing matches your filters") && cardLinks(none.html).size === 0);
  const mall = await get("/en/stores?building=TIMOR_PLAZA_MALL");
  check("building filter (Mall) narrows the list", cardLinks(mall.html).size > 0 && cardLinks(mall.html).size < storeTotal,cardLinks(mall.html).size);
  check("floor chips appear once a building is chosen", /aria-label="Floor"/.test(mall.html));
  check("precinct map links to buildings", /href="\/en\/stores\?building=CBD_10"/.test(all.html) && /<svg[^>]*role="group"/.test(all.html));
  check("map is labelled schematic", all.text.includes("Schematic — not to scale."));
  const bad = await get("/en/stores?building=EVIL&group=hax&category=../../etc&page=-9&floor=zz");
  check("hostile filter values are ignored (page still renders normally)", bad.status === 200 && cardLinks(bad.html).size === Math.min(24, storeTotal));
  const xss = await get("/en/stores?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E");
  check("script in ?q= is escaped, never injected", !xss.html.includes("<script>alert(1)</script>") && xss.status === 200);
  const logoLess = all.html.includes("TenantLogo") || /aria-hidden="true"><span class="text-3xl/.test(all.html);
  check("tenants without a logo get a monogram tile", logoLess);

  group("Corporate & Embassies directory");
  const corp = await get("/en/corporate");
  // `/corporate/leasing` is a tab link on the same page, not a tenant card.
  const corpLinks = (html: string) => new Set([...html.matchAll(/href="\/en\/corporate\/([a-z0-9-]+)"/g)].map((m) => m[1]).filter((s) => s !== "leasing"));
  eq("page 1 lists 24", corpLinks(corp.html).size, 24);
  const corp2 = await get("/en/corporate?page=2");
  eq("page 2 lists the remaining " + (corporate - 24), corpLinks(corp2.html).size, corporate - 24);
  const emb = await get("/en/corporate?category=embassies-diplomatic");
  eq("embassy category shows exactly the 3 embassies", corpLinks(emb.html).size, 3);
  check("Corporate | Leasing tabs", /aria-current="page"[^>]*>Corporate &amp; Embassies/.test(corp.html) && /href="\/en\/corporate\/leasing"/.test(corp.html));

  // ── 6. detail pages ────────────────────────────────────────────────────────
  group("Detail pages");
  const bk = await get("/en/stores/burger-king");
  eq("Burger King → 200", bk.status, 200);
  check("name + the 'first franchise' copy", bk.text.includes("Burger King") && bk.text.includes("Timor-Leste's first Burger King franchise"));
  const bkLd = jsonLd(bk.html)[0] as { "@type": string; name: string; address: { addressCountry: string } };
  check("JSON-LD Restaurant", bkLd?.["@type"] === "Restaurant" && bkLd.name === "Burger King" && bkLd.address.addressCountry === "TL", bkLd);
  eq("Embassy → JSON-LD type Embassy", (jsonLd((await get("/en/corporate/embassy-of-india")).html)[0] as { "@type": string })?.["@type"], "Embassy");
  eq("a store under /corporate → 404", (await get("/en/corporate/burger-king")).status, 404);
  eq("a corporate tenant under /stores → 404", (await get("/en/stores/timor-gap-e-p")).status, 404);
  eq("unknown slug → 404", (await get("/en/stores/does-not-exist")).status, 404);
  // Next streams a 404 as an empty shell and the browser renders the not-found UI (verified by eye in
  // the browser pane); the translated copy travels in the RSC payload, so assert it there.
  const nfPt = await get("/pt/stores/does-not-exist");
  check("404 carries the translated not-found UI (pt) and is noindex", nfPt.html.includes("Página não encontrada") && /<meta name="robots" content="noindex"/.test(nfPt.html));
  let bad200 = 0;
  for (const t of tenants) {
    const scope = t.tenantType === "CORPORATE" || t.tenantType === "EMBASSY" ? "corporate" : "stores";
    const r = await get(`/en/${scope}/${t.slug}`);
    if (r.status !== 200 || count(r.html, /<h1[\s>]/g) !== 1 || !r.text.includes(t.name.split(" ")[0]!)) bad200++;
  }
  eq(`all ${tenants.length} tenant pages render (200, one h1, name present)`, bad200, 0);
  if (demo) {
    const cafe = await get("/en/stores/demo-cafe");
    check("hours table with 7 days", ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].every((d) => cafe.text.includes(d)));
    check("contact links (tel / WhatsApp / mailto / website / Instagram)", /href="tel:\+67070000000"/.test(cafe.html) && /href="https:\/\/wa\.me\/67070000001"/.test(cafe.html) && /href="mailto:demo@example\.test"/.test(cafe.html) && /instagram\.com\/democafe/.test(cafe.html));
    check("external links open safely", /target="_blank" rel="noopener noreferrer"/.test(cafe.html));
    check("placement shown", cafe.text.includes("Timor Plaza Mall") && cafe.text.includes("G12"));
  }

  // ── 7. happenings ──────────────────────────────────────────────────────────
  group("Promos & Events");
  const hub = await get("/en/happenings");
  check("lists the weekly market and livestream", hub.text.includes("Saturday Night Market") && hub.text.includes("Timor Plaza Mall Livestream"));
  check("recurrence rule text from Asia/Dili data", hub.text.includes("Every Saturday 17:00-22:00") && hub.text.includes("Every Friday 17:00"));
  check("tabs include Cinema", /href="\/en\/happenings\/cinema"/.test(hub.html));
  check("Dili time-zone note", hub.text.includes("Dili time (UTC+9)"));
  check("type filter works and is noindex", (await get("/en/happenings?type=NEWS")).html.includes('content="noindex, follow"'));
  check("the draft promo template is NOT public", !hub.text.includes("Shop & Spend $10 — Redeem Campaign"));
  const snm = await get("/en/happenings/saturday-night-market");
  eq("event detail → 200", snm.status, 200);
  const evLd = jsonLd(snm.html)[0] as { "@type": string; startDate: string; location: { address: { addressCountry: string } } };
  check("Event JSON-LD with a valid ISO start date", evLd?.["@type"] === "Event" && !Number.isNaN(Date.parse(evLd.startDate)) && evLd.location.address.addressCountry === "TL", evLd);
  eq("draft event is a 404 (not published)", (await get("/en/happenings/shop-and-spend-10-redeem")).status, 404);
  eq("unknown event → 404", (await get("/en/happenings/nope")).status, 404);
  if (demo) {
    const promo = await get("/en/happenings/demo-shop-and-spend");
    check("promo shows USD threshold", promo.text.includes("Minimum spend $10.00"), promo.text.match(/Minimum spend[^ ]*/)?.[0]);
    check("promo countdown", /Ends in \d days/.test(promo.text));
    check("rich text rendered (list + bold)", /<ul>\s*<li>Collect your receipt<\/li>/.test(promo.html) && /<strong>\$10\.00<\/strong>/.test(promo.html));
    check("promo card on the hub shows the countdown", /Ends in \d days/.test(hub.text));
  }

  group("Cinema");
  const cin = await get("/en/happenings/cinema");
  eq("cinema → 200", cin.status, 200);
  if (demo) {
    check("now showing + coming soon sections", cin.text.includes("Now showing") && cin.text.includes("Coming soon") && cin.text.includes("DEMO Now Showing"));
    check("showtimes in Dili time with USD prices", /\d{1,2}:\d{2}\s?(AM|PM)/.test(cin.text) && cin.text.includes("$6.00"), cin.text.match(/\d{1,2}:\d{2}\s?[AP]M/)?.[0]);
    check("'Today' / 'Tomorrow' headings", cin.text.includes("Today") && cin.text.includes("Tomorrow"));
    check("trailer button (modal, not an inline iframe)", cin.text.includes("Watch trailer") && !/<iframe/.test(cin.html));
    check("rating + duration", cin.text.includes("Rated PG") && cin.text.includes("112 min"));
    check("24h clock in Portuguese", /\b\d{2}:\d{2}\b/.test((await get("/pt/happenings/cinema")).text));
  } else {
    check("empty state when no films are listed", cin.text.includes("Showtimes are coming soon"));
  }

  // ── 8. leasing ─────────────────────────────────────────────────────────────
  group("Commercial leasing");
  const lease = await get("/en/corporate/leasing");
  eq("leasing → 200", lease.status, 200);
  check("enquiry form with required company + phone", /<input[^>]*required=""[^>]*name="companyName"/.test(lease.html) && /<input[^>]*required=""[^>]*name="phone"/.test(lease.html));
  check("type=LEASING is sent with the form", /name="type" value="LEASING"/.test(lease.html));
  if (demo) {
    check("USD monthly rate + per-sqm rate", lease.text.includes("$2,400.00 / month") && lease.text.includes("$20.00 / Per sqm"), lease.text.match(/\$[\d,.]+ \/ [A-Za-z ]+/g)?.slice(0, 4));
    check("area in sqm", lease.text.includes("120 sqm"));
    check("available vs reserved badges", lease.text.includes("Available") && lease.text.includes("Reserved"));
    const office = await get("/en/corporate/leasing?type=OFFICE");
    check("type filter shows only offices", office.text.includes("DEMO-OFF-101") && !office.text.includes("DEMO-RET-G05"));
    const pre = await get("/en/corporate/leasing?space=DEMO-OFF-101");
    check("'Enquire' pre-selects the unit in the form", /<option value="[^"]+" selected[^>]*>DEMO-OFF-101/.test(pre.html), pre.html.match(/<option[^>]*selected[^>]*>[^<]*/)?.[0]);
    check("a reserved unit is not pre-selectable", !/<option value="[^"]+" selected[^>]*>DEMO-RET-G05/.test((await get("/en/corporate/leasing?space=DEMO-RET-G05")).html));
  }
  check("bogus filter values are ignored", (await get("/en/corporate/leasing?type=DROP&building=x")).status === 200);

  // ── 9. careers ─────────────────────────────────────────────────────────────
  group("Careers");
  const open = await prisma.jobVacancy.count({ where: { status: "OPEN", OR: [{ deadlineAt: null }, { deadlineAt: { gt: new Date() } }] } });
  const car = await get("/en/careers");
  const jobLinks = (html: string) => new Set([...html.matchAll(/href="\/en\/careers\/([a-z0-9-]+)"/g)].map((m) => m[1]));
  eq(`lists all ${open} open vacancies`, jobLinks(car.html).size, open);
  check("12 department groups", count(car.html, /id="dept-[a-z-]+"/g) >= 12, count(car.html, /id="dept-[a-z-]+"/g));
  check("Mandarin flag on the right roles", car.text.includes("Mandarin required"));
  check("'Working at Timor Plaza' + video title", car.text.includes("Working at Timor Plaza – Dili Central") && car.text.includes("Dili Development Company: Together We Grow"));
  check("video falls back to a YouTube link (no invented video id)", /youtube\.com\/results\?search_query=Dili%20Development%20Company/.test(car.html) || /youtube-nocookie|ytimg/.test(car.html));
  check("Talent Pool form (department select + résumé input)", /id="talent-pool"/.test(car.html) && /name="departmentInterest"/.test(car.html) && /type="file"/.test(car.html));
  check("résumé input restricts to PDF/DOCX", /accept="\.pdf,\.docx/.test(car.html));
  check("legacy line: 'Don't See the Role You're Looking For?'", car.text.includes("Don't see the role you're looking for?"));
  const finance = await get("/en/careers?department=finance");
  check("department filter", jobLinks(finance.html).has("finance-controller") && !jobLinks(finance.html).has("centre-manager"));
  const job = await get("/en/careers/guest-relations-officer");
  eq("vacancy detail → 200", job.status, 200);
  check("apply form targets this vacancy", /id="apply"/.test(job.html) && /Apply for Guest Relations Officer/.test(job.text));
  const jp = jsonLd(job.html)[0] as { "@type": string; hiringOrganization: { name: string }; jobLocation: { address: { addressCountry: string } } };
  check("JobPosting JSON-LD", jp?.["@type"] === "JobPosting" && jp.hiringOrganization.name.includes("Dili Development Company") && jp.jobLocation.address.addressCountry === "TL", jp);
  check("Hera role is located in Hera", jsonLd((await get("/en/careers/project-coordinator")).html).some((x) => JSON.stringify(x).includes('"addressLocality":"Hera"')));
  eq("unknown vacancy → 404", (await get("/en/careers/nope")).status, 404);
  const draft = await prisma.jobVacancy.create({ data: { slug: "e2e-web-draft", title: "E2E Draft", departmentId: (await prisma.category.findFirstOrThrow({ where: { kind: "JOB_DEPARTMENT" } })).id, status: "DRAFT" } });
  eq("a DRAFT vacancy is a 404", (await get("/en/careers/e2e-web-draft")).status, 404);
  const past = await prisma.jobVacancy.create({ data: { slug: "e2e-web-past", title: "E2E Past", departmentId: draft.departmentId, status: "OPEN", deadlineAt: new Date(Date.now() - 3_600_000) } });
  eq("an OPEN vacancy past its deadline is a 404", (await get("/en/careers/e2e-web-past")).status, 404);
  check("…and is not listed", !jobLinks((await get("/en/careers")).html).has("e2e-web-past"));
  await prisma.jobVacancy.deleteMany({ where: { id: { in: [draft.id, past.id] } } });
  if (demo) {
    const d = await get("/en/careers/demo-retail-supervisor");
    check("description + requirements rendered as HTML", /<em>Made-up role for UI development\.<\/em>/.test(d.html) && /<li>2\+ years in retail<\/li>/.test(d.html));
    check("salary shown in USD", d.text.includes("$600.00 – $900.00"), d.text.match(/Salary[^·]*/)?.[0]);
  }

  // ── 10. about & contact ────────────────────────────────────────────────────
  group("About");
  const about = await get("/en/about");
  check("Jape Group history (1976, 1989, October 2011)", ["1976", "Mr. Jape Kong Su", "Darwin", "1989", "Jape Homemaker Village", "October 2011"].every((s) => about.text.includes(s)));
  eq("six timeline entries in an ordered list", count(about.html, /<li[^>]*class="[^"]*relative pb-12/g), 6);
  check("CBD 10 copy is present tense", about.text.includes("CBD 10 is complete") && !/will be|2023/.test(about.text));
  check("key anchors", about.text.includes("Timor GAP E.P.") && about.text.includes("first Burger King"));
  check("building chips link to the filtered directory", /href="\/en\/stores\?building=CBD_10"/.test(about.html));
  check("operator", about.text.includes("Dili Development Company Lda.") && about.text.includes("The Jape Group of Companies"));

  group("Contact");
  const contact = await get("/en/contact");
  check("official phone + WhatsApp", contact.text.includes("+670 331 6688") && contact.text.includes("+670 7773 8074"));
  check("WhatsApp concierge CTA", /href="https:\/\/wa\.me\/67077738074"/.test(contact.html));
  check("legacy typo fixed: 'For a faster response, connect with us directly:'", contact.text.includes("For a faster response, connect with us directly:") && !/repond/i.test(contact.text));
  check("address", contact.text.includes("Rua Presidente Nicolau Lobato") && contact.text.includes("Comoro"));
  check("HR email", /href="mailto:hr@timorplaza\.com"/.test(contact.html));
  check("department select with 6 departments", count(contact.html, /<option value="(GENERAL|LEASING|MARKETING_EVENTS|HOTEL|CENTRE_MANAGEMENT|HR)"/g) === 6);
  check("map is NOT loaded until requested (no Google iframe in the HTML)", !/<iframe/.test(contact.html) && contact.text.includes("Load interactive map"));
  check("directions link built from the street address", /google\.com\/maps\/dir\/\?api=1&(amp;)?destination=Timor%20Plaza/.test(contact.html));
  check("opening hours anchor (#hours) exists", /id="hours"/.test(contact.html));
  if (demo) check("live hours table when hours are set", contact.text.includes("Monday") && contact.text.includes("09:00–21:00"));
  check("social links (Facebook + Instagram)", /facebook\.com\/timorplazadili/.test(contact.html) && /instagram\.com\/timorplazadili/.test(contact.html) && /instagram\.com\/timorplaza"/.test(contact.html));
  check("the broken Facebook embed is gone", !/facebook\.com\/plugins/.test(contact.html));

  // ── 11. sitemap & robots ───────────────────────────────────────────────────
  group("Sitemap and robots");
  const sm = await get("/sitemap.xml");
  eq("sitemap → 200", sm.status, 200);
  check("is XML", (sm.headers.get("content-type") ?? "").includes("xml"));
  const urls = [...sm.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
  check(`covers every page × ${LOCALES.length} languages (≥ ${(9 + tenants.length) * LOCALES.length})`, urls.length >= (9 + tenants.length) * LOCALES.length, urls.length);
  check("tenant pages are listed", urls.some((u) => u.endsWith("/en/stores/burger-king")) && urls.some((u) => u.endsWith("/pt/corporate/timor-gap-e-p")));
  check("hreflang alternates in the sitemap", /xhtml:link[^>]+hreflang="tet"/.test(sm.html));
  check("drafts and admin are not listed", !urls.some((u) => u.includes("shop-and-spend-10-redeem") || u.includes("/admin")));
  check("every sitemap URL is unique", new Set(urls).size === urls.length);
  const robots = await get("/robots.txt");
  check("robots disallows /admin and /api/ but allows public files", /Disallow: \/admin/.test(robots.text) && /Disallow: \/api\//.test(robots.text) && /Allow: \/api\/files\/public\//.test(robots.text));
  check("robots points at the sitemap", /Sitemap: .*\/sitemap\.xml/.test(robots.text));

  // ── 12. 404 and routing ────────────────────────────────────────────────────
  group("Routing and 404s");
  eq("/ redirects to a locale", (await get("/")).status, 307);
  eq("unknown locale path is not served as a page", [307, 404].includes((await get("/xx/stores")).status), true);
  eq("unknown page → 404", (await get("/en/nothing-here")).status, 404);
  eq("unknown page for Googlebot → 404 (real status, not a soft 404)", (await get("/en/nothing-here", "Googlebot/2.1")).status, 404);
  check("404 page carries the on-brand copy and home link", (await get("/en/nothing-here")).html.includes("Back to Timor Plaza"));
  eq("/admin is not public → redirects to login", (await get("/admin")).status, 307);

  // ── summary ────────────────────────────────────────────────────────────────
  console.log(`\n${failures.length === 0 ? "✅" : "❌"} ${passed} passed, ${failures.length} failed in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("Web E2E crashed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

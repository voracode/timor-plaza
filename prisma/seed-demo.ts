/**
 * DEMO DATA for local UI development ONLY.
 *
 * The real seed deliberately contains no cinema listings, leasing units, prices
 * or opening hours, because that information was never supplied. To see those
 * pages populated while developing, run:
 *
 *   npm run db:seed:demo            add the demo rows
 *   npm run db:seed:demo -- --remove   delete exactly those rows again
 *
 * Everything is labelled DEMO (codes `DEMO-…`, titles `DEMO …`, slugs `demo-…`)
 * and the numbers are made up. It refuses to run in production.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to create demo data with NODE_ENV=production.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const REMOVE = process.argv.includes("--remove");

const DAY = 24 * 60 * 60 * 1000;
const dili = (daysAhead: number, hour: number, minute = 0) => {
  // Build "today + N days at HH:mm Dili time" as a UTC instant (Dili = UTC+9).
  const base = new Date(Date.now() + 9 * 3_600_000 + daysAhead * DAY);
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), hour, minute) - 9 * 3_600_000);
};

const MALL_HOURS = Object.fromEntries(
  ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((d) => [d, [{ open: "09:00", close: "21:00" }]]),
);

async function remove() {
  await prisma.leasingSpace.deleteMany({ where: { code: { startsWith: "DEMO-" } } });
  await prisma.movie.deleteMany({ where: { slug: { startsWith: "demo-" } } });
  await prisma.eventPromo.deleteMany({ where: { slug: { startsWith: "demo-" } } });
  await prisma.jobVacancy.deleteMany({ where: { slug: { startsWith: "demo-" } } });
  await prisma.tenant.deleteMany({ where: { slug: { startsWith: "demo-" } } });
  await prisma.siteSetting.updateMany({ where: { key: "openingHours" }, data: { valueJson: { mall: null } } });
  console.log("Demo data removed.");
}

async function add() {
  const [mall, cbd10] = await Promise.all([
    prisma.building.findUniqueOrThrow({ where: { code: "TIMOR_PLAZA_MALL" } }),
    prisma.building.findUniqueOrThrow({ where: { code: "CBD_10" } }),
  ]);
  const gf = await prisma.floor.findFirstOrThrow({ where: { buildingId: mall.id, code: "GF" } });
  const retailCat = await prisma.category.findFirstOrThrow({ where: { kind: "DINING", slug: "cafes-bakery" } });
  const eventCat = await prisma.category.findFirstOrThrow({ where: { kind: "EVENT", slug: "shopping-campaigns" } });
  const newsCat = await prisma.category.findFirstOrThrow({ where: { kind: "EVENT", slug: "plaza-news" } });
  const dept = await prisma.category.findFirstOrThrow({ where: { kind: "JOB_DEPARTMENT", slug: "retail" } });

  // Leasing spaces (made-up sizes and USD rates)
  const spaces = [
    { code: "DEMO-OFF-101", buildingId: cbd10.id, floorId: null, spaceType: "OFFICE" as const, areaSqm: "120.00", monthlyRateUsd: "2400.00", status: "AVAILABLE" as const, amenities: ["Air conditioning", "Reception", "Parking"], descriptionEn: "DEMO unit — made-up data for UI development." },
    { code: "DEMO-RET-G05", buildingId: mall.id, floorId: gf.id, spaceType: "RETAIL" as const, areaSqm: "45.00", monthlyRateUsd: "1800.00", status: "RESERVED" as const, amenities: ["Street frontage"], descriptionEn: null },
    { code: "DEMO-ATR-01", buildingId: mall.id, floorId: gf.id, spaceType: "ATRIUM_BOOTH" as const, areaSqm: "12.00", monthlyRateUsd: "600.00", status: "AVAILABLE" as const, amenities: [], descriptionEn: null },
  ];
  for (const s of spaces) {
    await prisma.leasingSpace.upsert({
      where: { code: s.code },
      create: { ...s, areaSqm: new Prisma.Decimal(s.areaSqm), monthlyRateUsd: new Prisma.Decimal(s.monthlyRateUsd) },
      update: {},
    });
  }

  // Cinema
  const now = await prisma.movie.upsert({
    where: { slug: "demo-now-showing" },
    create: { slug: "demo-now-showing", title: "DEMO Now Showing", synopsis: "A made-up film used to check the cinema page layout.", genre: "Adventure", durationMin: 112, rating: "PG", status: "NOW_SHOWING", trailerUrl: "https://youtu.be/aaaaaaaaaaa" },
    update: {},
  });
  await prisma.showtime.deleteMany({ where: { movieId: now.id } });
  for (const [day, h, m, price, hall] of [[0, 19, 30, "6.00", "Hall 1"], [0, 21, 45, "6.00", "Hall 1"], [1, 14, 0, "5.00", "Hall 2"], [1, 19, 0, "6.00", "Hall 1"], [3, 17, 15, "6.00", "Hall 2"]] as const) {
    await prisma.showtime.create({ data: { movieId: now.id, startsAt: dili(day, h, m), hallName: hall, ticketPriceUsd: new Prisma.Decimal(price) } });
  }
  await prisma.movie.upsert({
    where: { slug: "demo-coming-soon" },
    create: { slug: "demo-coming-soon", title: "DEMO Coming Soon", genre: "Comedy", durationMin: 98, rating: "G", status: "COMING_SOON", releaseDate: dili(14, 0) },
    update: {},
  });

  // Promo with an expiry, and a news post
  await prisma.eventPromo.upsert({
    where: { slug: "demo-shop-and-spend" },
    create: {
      slug: "demo-shop-and-spend", type: "PROMO", status: "PUBLISHED", publishedAt: new Date(), categoryId: eventCat.id,
      titleEn: "DEMO Shop & Spend $10", summaryEn: "Made-up campaign to preview promo cards and countdowns.", contentEn: "<p>Spend a minimum of <strong>$10.00</strong> at participating stores.</p><ul><li>Collect your receipt</li><li>Redeem at the counter</li></ul>",
      minSpendUsd: new Prisma.Decimal("10.00"), locationText: "CBD 2, CBD 3, CBD 4 and CBD 10", startsAt: dili(-1, 0), expiresAt: dili(5, 23, 59),
    },
    update: { expiresAt: dili(5, 23, 59) },
  });
  await prisma.eventPromo.upsert({
    where: { slug: "demo-plaza-news" },
    create: { slug: "demo-plaza-news", type: "NEWS", status: "PUBLISHED", publishedAt: new Date(), categoryId: newsCat.id, titleEn: "DEMO Plaza news item", summaryEn: "A made-up announcement to preview the news cards.", contentEn: "<p>This is demo content.</p>" },
    update: {},
  });

  // A vacancy with description, and a tenant with hours + contact details
  await prisma.jobVacancy.upsert({
    where: { slug: "demo-retail-supervisor" },
    create: {
      slug: "demo-retail-supervisor", title: "DEMO Retail Supervisor", departmentId: dept.id, status: "OPEN", postedAt: new Date(), deadlineAt: dili(20, 23, 59), mandarinRequired: true,
      salaryMinUsd: new Prisma.Decimal("600"), salaryMaxUsd: new Prisma.Decimal("900"),
      descriptionEn: "<p>Lead a small retail team. <em>Made-up role for UI development.</em></p>", requirementsEn: "<ul><li>2+ years in retail</li><li>Good communication</li></ul>",
    },
    update: { deadlineAt: dili(20, 23, 59) },
  });
  await prisma.tenant.upsert({
    where: { slug: "demo-cafe" },
    create: {
      slug: "demo-cafe", name: "DEMO Café", tenantType: "DINING", categoryId: retailCat.id, buildingId: mall.id, floorId: gf.id, unitNumber: "G12",
      descriptionEn: "A made-up café used to preview a tenant page with hours and contact details.", phone: "+670 7000 0000", whatsapp: "+670 7000 0001", email: "demo@example.test", website: "https://example.com", instagram: "democafe",
      openingHoursJson: { mon: [{ open: "07:00", close: "19:00" }], tue: [{ open: "07:00", close: "19:00" }], wed: [{ open: "07:00", close: "19:00" }], thu: [{ open: "07:00", close: "19:00" }], fri: [{ open: "07:00", close: "21:00" }], sat: [{ open: "08:00", close: "22:00" }], sun: [] },
      isFeatured: true,
    },
    update: {},
  });

  // Mall opening hours
  await prisma.siteSetting.upsert({ where: { key: "openingHours" }, create: { key: "openingHours", valueJson: { mall: MALL_HOURS } }, update: { valueJson: { mall: MALL_HOURS } } });

  console.log("Demo data added (3 leasing spaces, 2 movies + showtimes, a promo, a news item, a vacancy, a café, mall hours).");
  console.log("Remove it again with: npm run db:seed:demo -- --remove");
}

(REMOVE ? remove() : add())
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

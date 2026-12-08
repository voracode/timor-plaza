import { z } from "zod";
import { locales } from "@/i18n/routing";
import { DAY_KEYS, parseDiliLocalInput, parseHm, type OpeningHours } from "@/lib/format";
import { cleanLine, cleanMultiline, sanitizeRichText } from "@/lib/sanitize";
import {
  emptyToUndefined,
  emailSchema,
  idSchema,
  lineText,
  phoneSchema,
  slugSchema,
  usdAmountSchema,
} from "./common";

// ─── Shared building blocks ──────────────────────────────────────────────────

/** Nullable variant used by PATCH bodies ("" or null clears the field). */
const clearable = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" ? null : v), schema.nullable().optional());

/*
 * Optional text/phone/e-mail fields. An empty string (what a cleared form input sends) means
 * "clear it": it is stored as NULL, so staff can empty a field after it was filled. (The shared
 * `optionalLine` family in ./common maps "" to "not provided", which is right for public forms
 * but made admin PATCHes silently ignore a cleared field.)
 */
const optionalLine = (max: number) => clearable(z.string().transform(cleanLine).pipe(z.string().max(max)));
const optionalMultiline = (max: number) => clearable(z.string().transform(cleanMultiline).pipe(z.string().max(max)));
const optionalPhone = clearable(phoneSchema);
const optionalEmail = clearable(emailSchema);

/**
 * A date-time entered in Asia/Dili. Accepts an ISO instant ("2026-12-31T08:00:00Z",
 * "…+09:00") or a bare datetime-local value ("2026-12-31T17:00") that is read as Dili time.
 */
export const diliDateTime = z
  .string()
  .transform((raw): Date | null => {
    const s = raw.trim();
    if (/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(s)) {
      const d = new Date(s);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    return parseDiliLocalInput(s);
  })
  .refine((d): d is Date => d !== null, "Invalid date/time (use YYYY-MM-DDTHH:mm in Dili time)")
  .transform((d) => d as Date);

const optionalDiliDateTime = clearable(diliDateTime);

/** Only same-site storage URLs or plain https links — never javascript:/data:. */
export const safeUrlSchema = z
  .string()
  .max(500)
  .refine(
    (v) => v.startsWith("/api/files/public/") || v.startsWith("/assets/") || /^https:\/\/[^\s]+$/i.test(v),
    "Must be an uploaded file path or an https:// URL",
  );

const optionalSafeUrl = clearable(safeUrlSchema);

const optionalHttpsUrl = clearable(
  z.string().max(300).refine((v) => /^https?:\/\/[^\s]+$/i.test(v), "Must be an http(s) URL"),
);

/** `@handle` or handle → handle. */
const optionalHandle = clearable(
  z.string().max(60).transform((v) => v.trim().replace(/^@/, "")).pipe(z.string().regex(/^[A-Za-z0-9._]+$/, "Invalid handle")),
);

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  q: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
});

export const idParamSchema = z.object({ id: idSchema });

/** Rich text from the CMS editor: sanitised before it is stored. */
const richText = (max: number) =>
  z.string().max(max).transform(sanitizeRichText);
const optionalRichText = (max: number) => clearable(richText(max));

// ─── Opening hours ───────────────────────────────────────────────────────────

const hmSchema = z.string().refine((v) => {
  try {
    parseHm(v);
    return true;
  } catch {
    return false;
  }
}, "Use HH:mm (00:00–24:00)");

const timeRangeSchema = z.object({ open: hmSchema, close: hmSchema });

export const openingHoursSchema = z
  .object(
    Object.fromEntries(DAY_KEYS.map((d) => [d, z.array(timeRangeSchema).max(4).optional()])) as Record<
      (typeof DAY_KEYS)[number],
      z.ZodOptional<z.ZodArray<typeof timeRangeSchema>>
    >,
  )
  .strict() satisfies z.ZodType<OpeningHours>;

// ─── Tenants ─────────────────────────────────────────────────────────────────

export const tenantTypes = ["RETAIL", "DINING", "CORPORATE", "EMBASSY", "BANK_ATM", "HOTEL_VENUE"] as const;

const tenantShape = {
  name: lineText(160, 1),
  slug: slugSchema.optional(),
  legalName: optionalLine(200),
  tenantType: z.enum(tenantTypes),
  categoryId: idSchema.nullable().optional(),
  buildingId: idSchema.nullable().optional(),
  floorId: idSchema.nullable().optional(),
  unitNumber: optionalLine(40),
  logoUrl: optionalSafeUrl,
  coverImageUrl: optionalSafeUrl,
  galleryUrls: z.array(safeUrlSchema).max(20).optional(),
  descriptionEn: optionalMultiline(4000),
  descriptionTet: optionalMultiline(4000),
  descriptionPt: optionalMultiline(4000),
  descriptionId: optionalMultiline(4000),
  openingHoursJson: z.union([openingHoursSchema, z.null()]).optional(),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  email: optionalEmail,
  website: optionalHttpsUrl,
  instagram: optionalHandle,
  facebook: optionalHandle,
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100_000).optional(),
};

export const tenantCreateSchema = z.object(tenantShape);
export const tenantUpdateSchema = z.object(tenantShape).partial();

export const tenantListQuerySchema = pageQuerySchema.extend({
  type: z.enum(tenantTypes).optional(),
  group: z.enum(["stores", "corporate"]).optional(),
  categoryId: idSchema.optional(),
  buildingId: idSchema.optional(),
  featured: z.enum(["true", "false"]).optional(),
  active: z.enum(["true", "false"]).optional(),
});

// ─── Buildings & floors ──────────────────────────────────────────────────────

export const buildingUpdateSchema = z
  .object({
    name: lineText(120),
    shortName: lineText(30),
    descriptionEn: optionalMultiline(2000),
    descriptionTet: optionalMultiline(2000),
    descriptionPt: optionalMultiline(2000),
    descriptionId: optionalMultiline(2000),
    sortOrder: z.number().int().min(0).max(1000),
    isActive: z.boolean(),
  })
  .partial();

export const floorSchema = z.object({
  code: z.string().trim().min(1).max(10).regex(/^[A-Za-z0-9]+$/, "Letters and digits only").transform((v) => v.toUpperCase()),
  name: lineText(60),
  sortOrder: z.number().int().min(0).max(100).default(0),
});
export const floorUpdateSchema = floorSchema.partial();

// ─── Events / promos / news ──────────────────────────────────────────────────

const recurrenceSchema = z
  .object({
    days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    start: hmSchema,
    end: hmSchema.optional(),
  })
  .refine((r) => new Set(r.days).size === r.days.length, "Duplicate weekdays");

const eventShape = {
  type: z.enum(["EVENT", "PROMO", "NEWS"]),
  slug: slugSchema.optional(),
  categoryId: idSchema.nullable().optional(),
  tenantId: idSchema.nullable().optional(),
  titleEn: lineText(200),
  titleTet: optionalLine(200),
  titlePt: optionalLine(200),
  titleId: optionalLine(200),
  summaryEn: optionalMultiline(500),
  summaryTet: optionalMultiline(500),
  summaryPt: optionalMultiline(500),
  summaryId: optionalMultiline(500),
  contentEn: optionalRichText(20_000),
  contentTet: optionalRichText(20_000),
  contentPt: optionalRichText(20_000),
  contentId: optionalRichText(20_000),
  posterUrl: optionalSafeUrl,
  bannerUrl: optionalSafeUrl,
  locationText: optionalLine(200),
  /** USD spend threshold for "Shop & Spend $X" campaigns. */
  minSpendUsd: z.union([usdAmountSchema, z.null()]).optional(),
  isRecurring: z.boolean().optional(),
  recurrenceRule: optionalLine(120),
  recurrenceJson: z.union([recurrenceSchema, z.null()]).optional(),
  startsAt: optionalDiliDateTime,
  expiresAt: optionalDiliDateTime,
  isFeatured: z.boolean().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
};

export const eventCreateSchema = z.object(eventShape).superRefine(eventRules);
export const eventUpdateSchema = z.object(eventShape).partial().superRefine(eventRules);

function eventRules(
  v: { startsAt?: Date | null; expiresAt?: Date | null; isRecurring?: boolean; recurrenceJson?: unknown },
  ctx: z.RefinementCtx,
) {
  if (v.startsAt && v.expiresAt && v.expiresAt <= v.startsAt) {
    ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "Must be after the start time" });
  }
  if (v.isRecurring === true && !v.recurrenceJson) {
    ctx.addIssue({ code: "custom", path: ["recurrenceJson"], message: "Required for recurring events" });
  }
}

export const eventListQuerySchema = pageQuerySchema.extend({
  type: z.enum(["EVENT", "PROMO", "NEWS"]).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

// ─── Cinema ──────────────────────────────────────────────────────────────────

const movieShape = {
  slug: slugSchema.optional(),
  title: lineText(200),
  synopsis: optionalMultiline(4000),
  posterUrl: optionalSafeUrl,
  trailerUrl: clearable(
    z.string().max(300).refine((v) => /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(v), "Must be a YouTube link"),
  ),
  genre: optionalLine(80),
  durationMin: clearable(z.number().int().min(1).max(600)),
  rating: optionalLine(10),
  status: z.enum(["NOW_SHOWING", "COMING_SOON"]),
  releaseDate: optionalDiliDateTime,
};
export const movieCreateSchema = z.object(movieShape);
export const movieUpdateSchema = z.object(movieShape).partial();

const showtimeShape = {
  startsAt: diliDateTime,
  hallName: lineText(60),
  ticketPriceUsd: usdAmountSchema,
  isActive: z.boolean().optional(),
};
export const showtimeCreateSchema = z.object(showtimeShape);
export const showtimeUpdateSchema = z.object(showtimeShape).partial();

// ─── Leasing spaces ──────────────────────────────────────────────────────────

const spaceShape = {
  code: z.string().trim().min(2).max(30).regex(/^[A-Za-z0-9._-]+$/, "Letters, digits, . _ - only").transform((v) => v.toUpperCase()),
  buildingId: idSchema,
  floorId: idSchema.nullable().optional(),
  spaceType: z.enum(["RETAIL", "OFFICE", "ATRIUM_BOOTH", "WAREHOUSE"]),
  areaSqm: z.coerce.number().positive().max(1_000_000).transform((n) => Math.round(n * 100) / 100),
  /** USD per month for the whole unit. */
  monthlyRateUsd: usdAmountSchema,
  status: z.enum(["AVAILABLE", "RESERVED", "LEASED"]).optional(),
  floorplanPdfUrl: optionalSafeUrl,
  amenities: z.array(lineText(60)).max(30).optional(),
  descriptionEn: optionalMultiline(2000),
  descriptionTet: optionalMultiline(2000),
  descriptionPt: optionalMultiline(2000),
  descriptionId: optionalMultiline(2000),
  isFeatured: z.boolean().optional(),
};
export const spaceCreateSchema = z.object(spaceShape);
export const spaceUpdateSchema = z.object(spaceShape).partial();

export const spaceListQuerySchema = pageQuerySchema.extend({
  status: z.enum(["AVAILABLE", "RESERVED", "LEASED"]).optional(),
  spaceType: z.enum(["RETAIL", "OFFICE", "ATRIUM_BOOTH", "WAREHOUSE"]).optional(),
  buildingId: idSchema.optional(),
});

// ─── Inquiries (inbox + leasing CRM) ─────────────────────────────────────────

export const inquiryListQuerySchema = pageQuerySchema.extend({
  type: z.enum(["CONTACT", "LEASING", "EVENT_BOOKING", "HOTEL_GROUP"]).optional(),
  status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED", "SPAM"]).optional(),
  leadStage: z.enum(["NEW", "CONTACTED", "SITE_VISIT", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST"]).optional(),
  assignedToId: idSchema.optional(),
});

export const inquiryUpdateSchema = z
  .object({
    status: z.enum(["NEW", "IN_PROGRESS", "RESOLVED", "SPAM"]),
    leadStage: z.enum(["NEW", "CONTACTED", "SITE_VISIT", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST"]),
    assignedToId: idSchema.nullable(),
    internalNotes: z.string().max(5000).transform((v) => v.trim()),
    isUrgent: z.boolean(),
  })
  .partial();

// ─── Careers ─────────────────────────────────────────────────────────────────

const vacancyShape = {
  slug: slugSchema.optional(),
  title: lineText(160),
  departmentId: idSchema,
  location: z.enum(["DILI", "HERA"]).optional(),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT"]).optional(),
  salaryMinUsd: z.union([usdAmountSchema, z.null()]).optional(),
  salaryMaxUsd: z.union([usdAmountSchema, z.null()]).optional(),
  mandarinRequired: z.boolean().optional(),
  descriptionEn: optionalRichText(20_000),
  descriptionTet: optionalRichText(20_000),
  requirementsEn: optionalRichText(20_000),
  requirementsTet: optionalRichText(20_000),
  deadlineAt: optionalDiliDateTime,
  status: z.enum(["DRAFT", "OPEN", "CLOSED"]).optional(),
  sortOrder: z.number().int().min(0).max(100_000).optional(),
};
const salaryRule = (v: { salaryMinUsd?: number | null; salaryMaxUsd?: number | null }, ctx: z.RefinementCtx) => {
  if (v.salaryMinUsd != null && v.salaryMaxUsd != null && v.salaryMaxUsd < v.salaryMinUsd) {
    ctx.addIssue({ code: "custom", path: ["salaryMaxUsd"], message: "Must not be lower than the minimum" });
  }
};
export const vacancyCreateSchema = z.object(vacancyShape).superRefine(salaryRule);
export const vacancyUpdateSchema = z.object(vacancyShape).partial().superRefine(salaryRule);

export const vacancyListQuerySchema = pageQuerySchema.extend({
  status: z.enum(["DRAFT", "OPEN", "CLOSED"]).optional(),
  departmentId: idSchema.optional(),
});

export const applicationStatuses = ["NEW", "SCREENING", "INTERVIEW", "OFFERED", "HIRED", "REJECTED"] as const;

export const applicationListQuerySchema = pageQuerySchema.extend({
  status: z.enum(applicationStatuses).optional(),
  vacancyId: idSchema.optional(),
  /** "talent-pool" = applications that are not tied to a vacancy. */
  pool: z.enum(["talent-pool"]).optional(),
});

export const applicationUpdateSchema = z
  .object({
    status: z.enum(applicationStatuses),
    hrNotes: z.string().max(5000).transform((v) => v.trim()),
    /** Also e-mail the applicant about the new status (INTERVIEW / OFFERED / REJECTED). */
    notifyApplicant: z.boolean(),
  })
  .partial();

// ─── Users ───────────────────────────────────────────────────────────────────

const roleSchema = z.enum([
  "SUPER_ADMIN",
  "MARKETING_MANAGER",
  "DIRECTORY_LEASING_OFFICER",
  "HR_RECRUITER",
  "CONCIERGE_SUPPORT",
  "VIEWER_AUDITOR",
]);

export const passwordSchema = z
  .string()
  .min(12, "At least 12 characters")
  .max(128)
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), "Use upper- and lower-case letters and a digit");

export const userCreateSchema = z.object({
  name: lineText(120, 2),
  email: emailSchema,
  role: roleSchema,
  /** Omit to have a strong temporary password generated (returned once). */
  password: passwordSchema.optional(),
});

export const userUpdateSchema = z
  .object({ name: lineText(120, 2), role: roleSchema, isActive: z.boolean() })
  .partial();

export const userListQuerySchema = pageQuerySchema.extend({
  role: roleSchema.optional(),
  active: z.enum(["true", "false"]).optional(),
});

// ─── Audit logs & newsletter ─────────────────────────────────────────────────

export const auditListQuerySchema = pageQuerySchema.extend({
  actorId: idSchema.optional(),
  action: z
    .enum(["CREATE", "UPDATE", "DELETE", "LOGIN", "LOGIN_FAILED", "LOGOUT", "EXPORT", "DOWNLOAD", "STATUS_CHANGE"])
    .optional(),
  entityType: z.preprocess(emptyToUndefined, z.string().max(60).optional()),
  entityId: z.preprocess(emptyToUndefined, z.string().max(80).optional()),
  /** Dili wall-clock range, e.g. 2026-12-01T00:00 */
  from: z.preprocess(emptyToUndefined, diliDateTime.optional()),
  to: z.preprocess(emptyToUndefined, diliDateTime.optional()),
});

export const subscriberListQuerySchema = pageQuerySchema.extend({
  active: z.enum(["true", "false"]).optional(),
});

export const subscriberUpdateSchema = z.object({ isActive: z.boolean() });

// ─── Site settings (one schema per key) ──────────────────────────────────────

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const SETTING_SCHEMAS = {
  contact: z.object({ phone: lineText(30), whatsapp: lineText(30), hrEmail: email }),
  address: z.object({
    street: lineText(120),
    district: lineText(80),
    city: lineText(80),
    country: lineText(80),
    landmark: optionalLine(120),
    operator: lineText(120),
    group: lineText(120),
    lat: z.union([z.number().min(-90).max(90), z.null()]),
    lng: z.union([z.number().min(-180).max(180), z.null()]),
  }),
  social: z.object({
    facebook: z.object({ handle: lineText(60), label: lineText(60) }),
    instagram: z.array(lineText(60)).max(5),
    youtube: z.array(lineText(80)).max(5),
  }),
  hero: z.object({
    slides: z.array(z.object({ kind: z.enum(["event", "banner"]), slug: slugSchema.optional(), imageUrl: safeUrlSchema.optional() })).max(10),
    autoplayMs: z.number().int().min(2000).max(30_000),
  }),
  notifications: z.object({
    emailEnabled: z.boolean(),
    telegramEnabled: z.boolean(),
    hrEmail: email.optional(),
    /** Inbox for new contact / leasing enquiries. No address is assumed: set it here. */
    inquiryEmail: email.optional(),
  }),
  /** Mall opening hours (Asia/Dili). `null` until confirmed: the site then shows no Open/Closed status. */
  openingHours: z.object({ mall: z.union([openingHoursSchema, z.null()]) }),
  /** 11-character YouTube video ids; `null` shows a link to YouTube instead of an embed. */
  videos: z.object({
    aboutYoutubeId: z.union([z.string().regex(/^[A-Za-z0-9_-]{11}$/, "Not a YouTube video id"), z.null()]),
    careersYoutubeId: z.union([z.string().regex(/^[A-Za-z0-9_-]{11}$/, "Not a YouTube video id"), z.null()]),
  }),
  localization: z.object({
    defaultLocale: z.enum(locales),
    locales: z.array(z.enum(locales)).min(1),
    timeZone: z.literal("Asia/Dili"),
    currency: z.literal("USD"),
  }),
} as const;

export type SettingKey = keyof typeof SETTING_SCHEMAS;
export const settingKeySchema = z.enum(Object.keys(SETTING_SCHEMAS) as [SettingKey, ...SettingKey[]]);

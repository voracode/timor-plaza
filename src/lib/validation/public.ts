import { z } from "zod";
import {
  consentSchema,
  emailSchema,
  honeypotSchema,
  idSchema,
  lineText,
  localeSchema,
  multilineText,
  optionalLine,
  optionalMultiline,
  optionalPhone,
  optionalUsdAmount,
  phoneSchema,
  slugSchema,
} from "./common";

// ─── Inquiries ───────────────────────────────────────────────────────────────

export const contactDepartments = [
  "GENERAL",
  "LEASING",
  "MARKETING_EVENTS",
  "HOTEL",
  "CENTRE_MANAGEMENT",
  "HR",
] as const;

const inquiryBase = {
  fullName: lineText(120, 2),
  email: emailSchema,
  phone: optionalPhone,
  message: multilineText(4000, 10),
  locale: localeSchema.default("en"),
  /** honeypot: must stay empty */
  hp: honeypotSchema,
};

export const contactInquirySchema = z.object({
  ...inquiryBase,
  type: z.literal("CONTACT").default("CONTACT"),
  department: z.enum(contactDepartments).default("GENERAL"),
  companyName: optionalLine(160),
});

export const leasingInquirySchema = z.object({
  ...inquiryBase,
  type: z.literal("LEASING").default("LEASING"),
  companyName: lineText(160, 2),
  phone: phoneSchema,
  leasingSpaceId: z.preprocess((v) => (v === "" ? undefined : v), idSchema.optional()),
  budgetUsd: optionalUsdAmount,
});

export const eventBookingSchema = z.object({
  ...inquiryBase,
  type: z.literal("EVENT_BOOKING"),
  companyName: optionalLine(160),
  budgetUsd: optionalUsdAmount,
});

export const hotelGroupSchema = z.object({
  ...inquiryBase,
  type: z.literal("HOTEL_GROUP"),
  companyName: optionalLine(160),
  budgetUsd: optionalUsdAmount,
});

/** Used by the generic POST /api/inquiries endpoint. */
export const anyInquirySchema = z.discriminatedUnion("type", [
  contactInquirySchema.extend({ type: z.literal("CONTACT") }),
  leasingInquirySchema.extend({ type: z.literal("LEASING") }),
  eventBookingSchema,
  hotelGroupSchema,
]);

export type AnyInquiryInput = z.infer<typeof anyInquirySchema>;
export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;
export type LeasingInquiryInput = z.infer<typeof leasingInquirySchema>;

// ─── Newsletter ──────────────────────────────────────────────────────────────

export const newsletterSchema = z.object({
  email: emailSchema,
  locale: localeSchema.default("en"),
  hp: honeypotSchema,
});

// ─── Careers ─────────────────────────────────────────────────────────────────

/** Text fields of the multipart application form (the résumé is a separate file part). */
export const applicationFieldsSchema = z.object({
  fullName: lineText(120, 2),
  email: emailSchema,
  phone: phoneSchema,
  coverLetter: optionalMultiline(5000),
  /** Vacancy slug. Omit for a general Talent Pool submission. */
  vacancySlug: z.preprocess((v) => (v === "" ? undefined : v), slugSchema.optional()),
  /** Talent Pool only: preferred department (JOB_DEPARTMENT category slug). */
  departmentInterest: z.preprocess((v) => (v === "" ? undefined : v), slugSchema.optional()),
  consent: consentSchema,
  locale: localeSchema.default("en"),
  hp: honeypotSchema,
});

export type ApplicationFields = z.infer<typeof applicationFieldsSchema>;

// ─── Search ──────────────────────────────────────────────────────────────────

export const searchTypes = ["stores", "dining", "corporate", "events", "jobs"] as const;
export type SearchType = (typeof searchTypes)[number];

export const searchQuerySchema = z.object({
  q: lineText(100, 2),
  /** Comma separated subset of searchTypes; default = all. */
  types: z
    .string()
    .optional()
    .transform((v) =>
      v
        ? v
            .split(",")
            .map((s) => s.trim())
            .filter((s): s is SearchType => (searchTypes as readonly string[]).includes(s))
        : [...searchTypes],
    ),
  /** Max results per group. */
  limit: z.coerce.number().int().min(1).max(20).default(5),
  locale: localeSchema.default("en"),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

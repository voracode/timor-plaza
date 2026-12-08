import { z } from "zod";
import { locales } from "@/i18n/routing";
import { cleanLine, cleanMultiline, normalizeEmail } from "@/lib/sanitize";

/** HTML forms send "" for empty optional inputs; treat that as "not provided". */
export const emptyToUndefined = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

export const localeSchema = z.enum(locales);

/** Required single-line text (sanitised, then length-checked). */
export const lineText = (max: number, min = 1) =>
  z.string().transform(cleanLine).pipe(z.string().min(min).max(max));

/** Optional single-line text; "" becomes undefined. */
export const optionalLine = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().transform(cleanLine).pipe(z.string().max(max)).optional());

/** Required multi-line plain text. */
export const multilineText = (max: number, min = 1) =>
  z.string().transform(cleanMultiline).pipe(z.string().min(min).max(max));

export const optionalMultiline = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().transform(cleanMultiline).pipe(z.string().max(max)).optional());

export const emailSchema = z.string().transform(normalizeEmail).pipe(z.email().max(254));

/** International-ish phone: optional +, digits, spaces, parentheses, dashes. */
export const phoneSchema = z
  .string()
  .transform(cleanLine)
  .pipe(z.string().regex(/^\+?[0-9 ()-]{6,20}$/, "Invalid phone number"));

export const optionalPhone = z.preprocess(emptyToUndefined, phoneSchema.optional());

/** USD amount with at most 2 decimals, non-negative. */
export const usdAmountSchema = z.coerce
  .number()
  .finite()
  .min(0)
  .max(100_000_000)
  .transform((n) => Math.round(n * 100) / 100);

export const optionalUsdAmount = z.preprocess(emptyToUndefined, usdAmountSchema.optional());

export const slugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

/** cuid / generated ids. */
export const idSchema = z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

/** Checkbox-ish consent value from JSON ("true", true) or multipart ("on"). */
export const consentSchema = z
  .union([z.literal(true), z.literal("true"), z.literal("on"), z.literal("1")])
  .transform(() => true as const);

/** Hidden honeypot input. Humans leave it empty; bots fill it. */
export const honeypotSchema = z.string().max(200).optional();

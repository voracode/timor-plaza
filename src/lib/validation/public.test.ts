import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import {
  anyInquirySchema,
  applicationFieldsSchema,
  contactInquirySchema,
  leasingInquirySchema,
  newsletterSchema,
  searchQuerySchema,
} from "./public";

const fieldErrors = (schema: z.ZodType, input: unknown) => {
  const r = schema.safeParse(input);
  assert.equal(r.success, false);
  return Object.keys(z.flattenError((r as { error: z.ZodError }).error).fieldErrors);
};

describe("contact inquiry", () => {
  const valid = { fullName: "  Maria   da Silva ", email: " Maria@Example.COM ", message: "Hello, I have a question about opening hours." };

  it("normalises input and applies defaults", () => {
    const out = contactInquirySchema.parse(valid);
    assert.equal(out.fullName, "Maria da Silva");
    assert.equal(out.email, "maria@example.com");
    assert.equal(out.type, "CONTACT");
    assert.equal(out.department, "GENERAL");
    assert.equal(out.locale, "en");
    assert.equal(out.phone, undefined);
  });

  it("treats empty optional strings from HTML forms as absent", () => {
    const out = contactInquirySchema.parse({ ...valid, phone: "", companyName: "  " });
    assert.equal(out.phone, undefined);
    assert.equal(out.companyName, undefined);
  });

  it("reports every invalid field", () => {
    assert.deepEqual(
      fieldErrors(contactInquirySchema, { fullName: "A", email: "nope", message: "short", phone: "abc" }).sort(),
      ["email", "fullName", "message", "phone"],
    );
  });

  it("rejects unknown departments and locales", () => {
    assert.ok(fieldErrors(contactInquirySchema, { ...valid, department: "ADMIN" }).includes("department"));
    assert.ok(fieldErrors(contactInquirySchema, { ...valid, locale: "fr" }).includes("locale"));
  });

  it("strips control characters from free text", () => {
    const out = contactInquirySchema.parse({ ...valid, message: "Line one\u0000\n\n\n\nLine two" + String.fromCharCode(0x200b) });
    assert.equal(out.message, "Line one\n\nLine two");
  });
});

describe("leasing inquiry", () => {
  const valid = {
    fullName: "João Pereira",
    email: "joao@company.tl",
    phone: "+670 7773 8074",
    companyName: "Pereira Lda",
    message: "We would like to lease an office of about 120 sqm.",
  };

  it("requires company and phone, and parses the budget in USD", () => {
    const out = leasingInquirySchema.parse({ ...valid, budgetUsd: "2500.456" });
    assert.equal(out.budgetUsd, 2500.46);
    assert.deepEqual(fieldErrors(leasingInquirySchema, { ...valid, companyName: undefined, phone: undefined }).sort(), ["companyName", "phone"]);
  });

  it("rejects negative and absurd budgets", () => {
    assert.ok(fieldErrors(leasingInquirySchema, { ...valid, budgetUsd: -5 }).includes("budgetUsd"));
    assert.ok(fieldErrors(leasingInquirySchema, { ...valid, budgetUsd: 10 ** 12 }).includes("budgetUsd"));
  });
});

describe("generic inquiry (discriminated by type)", () => {
  const base = { fullName: "Ana", email: "ana@example.com", message: "A long enough message here." };

  it("routes by type and enforces per-type rules", () => {
    assert.equal(anyInquirySchema.parse({ ...base, type: "EVENT_BOOKING" }).type, "EVENT_BOOKING");
    assert.equal(anyInquirySchema.parse({ ...base, type: "HOTEL_GROUP" }).type, "HOTEL_GROUP");
    assert.ok(fieldErrors(anyInquirySchema, { ...base, type: "LEASING" }).includes("companyName"));
    assert.ok(fieldErrors(anyInquirySchema, { ...base, type: "SPAM" }).includes("type"));
  });
});

describe("newsletter", () => {
  it("normalises the address", () => {
    assert.equal(newsletterSchema.parse({ email: " A@B.CO " }).email, "a@b.co");
    assert.ok(fieldErrors(newsletterSchema, { email: "a@b" }).includes("email"));
  });
});

describe("job application fields", () => {
  const valid = { fullName: "Ana Costa", email: "ana@example.com", phone: "+670 7000 0000", consent: "on" };

  it("accepts multipart-style consent values and an absent vacancy (talent pool)", () => {
    const out = applicationFieldsSchema.parse(valid);
    assert.equal(out.consent, true);
    assert.equal(out.vacancySlug, undefined);
    assert.equal(applicationFieldsSchema.parse({ ...valid, consent: "true", vacancySlug: "centre-manager" }).vacancySlug, "centre-manager");
  });

  it("requires consent and a valid slug", () => {
    assert.ok(fieldErrors(applicationFieldsSchema, { ...valid, consent: undefined }).includes("consent"));
    assert.ok(fieldErrors(applicationFieldsSchema, { ...valid, consent: "off" }).includes("consent"));
    assert.ok(fieldErrors(applicationFieldsSchema, { ...valid, vacancySlug: "../etc/passwd" }).includes("vacancySlug"));
  });
});

describe("search query", () => {
  it("defaults to all groups and 5 results", () => {
    const q = searchQuerySchema.parse({ q: "  burger  " });
    assert.equal(q.q, "burger");
    assert.deepEqual(q.types, ["stores", "dining", "corporate", "events", "jobs"]);
    assert.equal(q.limit, 5);
  });

  it("keeps only known groups and caps the limit", () => {
    assert.deepEqual(searchQuerySchema.parse({ q: "ab", types: "stores, jobs ,bogus" }).types, ["stores", "jobs"]);
    assert.ok(fieldErrors(searchQuerySchema, { q: "ab", limit: 500 }).includes("limit"));
    assert.ok(fieldErrors(searchQuerySchema, { q: "a" }).includes("q"));
    assert.ok(fieldErrors(searchQuerySchema, { q: "x".repeat(101) }).includes("q"));
  });
});

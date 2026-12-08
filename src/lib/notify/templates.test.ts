import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applicantConfirmation,
  applicantStatusEmail,
  applicationAlert,
  inquiryAlert,
  inquiryTelegram,
} from "./templates";

const base = {
  id: "q1",
  type: "LEASING" as const,
  department: "LEASING",
  fullName: 'Eve <script>alert("x")</script>',
  email: "eve@example.com",
  phone: "+670 7000 0000",
  companyName: "Evil & Co",
  message: "<img src=x onerror=alert(1)>\nPlease call me.",
  budgetUsd: "2500",
  spaceCode: "CBD10-A3",
  createdAt: new Date("2026-12-08T08:05:09Z"),
  adminUrl: "https://timorplaza.com/admin/inquiries/q1",
};

describe("inquiry alert", () => {
  it("escapes user input in HTML and keeps the text part markup-free", () => {
    const mail = inquiryAlert(base);
    assert.doesNotMatch(mail.html, /<script>|<img src=x/);
    assert.match(mail.html, /&lt;script&gt;/);
    assert.match(mail.html, /Evil &amp; Co/);
    // The text version is plain text for a plain-text client (no HTML interpretation).
    assert.match(mail.text, /Please call me\./);
  });

  it("formats the budget in USD and times in Asia/Dili", () => {
    const mail = inquiryAlert(base);
    assert.match(mail.text, /Budget: \$2,500\.00/);
    assert.match(mail.text, /Received: 2026-12-08 17:05:09 Asia\/Dili/);
  });

  it("keeps the subject on a single line and flags urgent items", () => {
    const mail = inquiryAlert({ ...base, fullName: "Bob\r\nBcc: attacker@evil.example", isUrgent: true });
    assert.doesNotMatch(mail.subject, /[\r\n]/);
    assert.match(mail.subject, /^\[URGENT\] Leasing lead/);
  });

  it("Telegram text is one short plain-text block", () => {
    const t = inquiryTelegram(base);
    assert.match(t, /Leasing lead — Eve/);
    assert.match(t, /budget \$2,500\.00/);
    assert.match(t, /https:\/\/timorplaza\.com\/admin\/inquiries\/q1$/);
  });
});

describe("career e-mails", () => {
  it("HR alert names the role and escapes the applicant", () => {
    const mail = applicationAlert({
      id: "a1",
      fullName: "<b>Ana</b>",
      email: "ana@example.com",
      phone: "+670 1",
      vacancyTitle: "Guest Relations Officer",
      departmentName: "Timor Plaza Hotel",
      mandarinRequired: true,
      createdAt: new Date("2026-12-08T08:00:00Z"),
      adminUrl: "https://timorplaza.com/admin/careers/applications/a1",
    });
    assert.match(mail.subject, /Guest Relations Officer/);
    assert.match(mail.html, /&lt;b&gt;Ana&lt;\/b&gt;/);
    assert.match(mail.text, /Mandarin required: Yes/);
  });

  it("confirmation is localized and falls back to English", () => {
    const pt = applicantConfirmation("pt", { fullName: "Ana", vacancyTitle: "Retail Assistant" });
    assert.match(pt.subject, /Recebemos a sua candidatura/);
    const tet = applicantConfirmation("tet", { fullName: "Ana", vacancyTitle: null });
    assert.match(tet.text, /Bankun Talentu/);
    const fallback = applicantConfirmation("xx", { fullName: "Ana", vacancyTitle: "X" });
    assert.match(fallback.subject, /We received your application/);
  });

  it("status e-mails exist only for interview / offer / rejection, in every language", () => {
    for (const locale of ["en", "tet", "pt", "id"]) {
      for (const status of ["INTERVIEW", "OFFERED", "REJECTED"]) {
        const mail = applicantStatusEmail(locale, status, { fullName: "Ana", vacancyTitle: "Retail Assistant" });
        assert.ok(mail, `${locale}/${status}`);
        assert.match(mail.subject + mail.text, /Retail Assistant/);
        assert.doesNotMatch(mail.text, /\{role\}/);
      }
    }
    assert.equal(applicantStatusEmail("en", "SCREENING", { fullName: "Ana" }), null);
    assert.equal(applicantStatusEmail("en", "NEW", { fullName: "Ana" }), null);
    assert.equal(applicantStatusEmail("en", "HIRED", { fullName: "Ana" }), null);
  });

  it("status e-mails escape the role title", () => {
    const mail = applicantStatusEmail("en", "INTERVIEW", { fullName: "Ana", vacancyTitle: "<script>x</script>" });
    assert.doesNotMatch(mail!.html, /<script>/);
  });

  it("confirmation escapes the applicant's name", () => {
    const mail = applicantConfirmation("en", { fullName: '"><script>1</script>', vacancyTitle: "X" });
    assert.doesNotMatch(mail.html, /<script>/);
  });
});

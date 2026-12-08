import { formatAuditTimestamp, formatUsd } from "@/lib/format";
import { escapeHtml } from "@/lib/sanitize";

/**
 * Pure e-mail / alert templates. Every user-supplied value is escaped before it
 * reaches HTML, and the plain-text part never contains markup.
 */

export interface MailContent {
  subject: string;
  text: string;
  html: string;
}

const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

function layout(title: string, rows: [label: string, value: string][], body?: string, link?: { url: string; label: string }): string {
  const rowHtml = rows
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#475569;white-space:nowrap;vertical-align:top">${escapeHtml(k)}</td><td style="padding:4px 0">${escapeHtml(v)}</td></tr>`,
    )
    .join("");
  const bodyHtml = body
    ? `<div style="margin:16px 0;padding:12px;border-left:3px solid #0d9488;background:#f8fafc;white-space:pre-wrap">${escapeHtml(body)}</div>`
    : "";
  const linkHtml = link
    ? `<p><a href="${escapeHtml(link.url)}" style="color:#0369a1">${escapeHtml(link.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f172a;max-width:600px">
<h2 style="margin:0 0 12px">${escapeHtml(title)}</h2>
<table style="border-collapse:collapse;font-size:14px">${rowHtml}</table>${bodyHtml}${linkHtml}
</body></html>`;
}

// ─── Inquiries ───────────────────────────────────────────────────────────────

export interface InquiryAlert {
  id: string;
  type: "CONTACT" | "LEASING" | "EVENT_BOOKING" | "HOTEL_GROUP";
  department: string;
  fullName: string;
  email: string;
  phone?: string | null;
  companyName?: string | null;
  message: string;
  budgetUsd?: { toString(): string } | number | string | null;
  spaceCode?: string | null;
  isUrgent?: boolean;
  createdAt: Date;
  adminUrl: string;
}

const TYPE_LABEL: Record<InquiryAlert["type"], string> = {
  CONTACT: "Contact enquiry",
  LEASING: "Leasing lead",
  EVENT_BOOKING: "Event / atrium booking",
  HOTEL_GROUP: "Hotel group enquiry",
};

export function inquiryAlert(a: InquiryAlert): MailContent {
  const label = TYPE_LABEL[a.type];
  const budget = a.budgetUsd != null ? formatUsd(a.budgetUsd) : "";
  const rows: [string, string][] = [
    ["Type", label],
    ["Department", a.department],
    ["Name", a.fullName],
    ["Email", a.email],
    ["Phone", a.phone ?? ""],
    ["Company", a.companyName ?? ""],
    ["Space", a.spaceCode ?? ""],
    ["Budget", budget],
    ["Received", formatAuditTimestamp(a.createdAt)],
  ];
  const subject = oneLine(`${a.isUrgent ? "[URGENT] " : ""}${label}: ${a.fullName}${a.companyName ? ` (${a.companyName})` : ""}`);
  const text =
    `${label}\n\n` +
    rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n") +
    `\n\n${a.message}\n\nOpen in admin: ${a.adminUrl}\n`;
  return { subject, text, html: layout(label, rows, a.message, { url: a.adminUrl, label: "Open in admin" }) };
}

/** Short plain-text version for Telegram (no markup, so nothing can be injected). */
export function inquiryTelegram(a: InquiryAlert): string {
  const budget = a.budgetUsd != null ? ` · budget ${formatUsd(a.budgetUsd)}` : "";
  return oneLine(
    `${a.isUrgent ? "URGENT " : ""}${TYPE_LABEL[a.type]} — ${a.fullName}${a.companyName ? ` (${a.companyName})` : ""}${budget}`,
  ) + `\n${a.adminUrl}`;
}

// ─── Careers ─────────────────────────────────────────────────────────────────

export interface ApplicationAlert {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  vacancyTitle?: string | null;
  departmentName?: string | null;
  mandarinRequired?: boolean;
  createdAt: Date;
  adminUrl: string;
}

export function applicationAlert(a: ApplicationAlert): MailContent {
  const target = a.vacancyTitle ?? "General Talent Pool";
  const rows: [string, string][] = [
    ["Position", target],
    ["Department", a.departmentName ?? ""],
    ["Mandarin required", a.mandarinRequired ? "Yes" : ""],
    ["Applicant", a.fullName],
    ["Email", a.email],
    ["Phone", a.phone],
    ["Received", formatAuditTimestamp(a.createdAt)],
  ];
  return {
    subject: oneLine(`New application: ${target} — ${a.fullName}`),
    text:
      `New job application\n\n` +
      rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n") +
      `\n\nReview in admin: ${a.adminUrl}\n`,
    html: layout("New job application", rows, undefined, { url: a.adminUrl, label: "Review in admin" }),
  };
}

export function applicationTelegram(a: ApplicationAlert): string {
  return oneLine(`New application — ${a.vacancyTitle ?? "Talent Pool"} — ${a.fullName}`) + `\n${a.adminUrl}`;
}

// ─── Applicant confirmation (localized) ──────────────────────────────────────

type Loc = "en" | "tet" | "pt" | "id";

const CONFIRMATION: Record<Loc, { subject: (t: string) => string; greeting: (n: string) => string; body: (t: string) => string; sign: string }> = {
  en: {
    subject: (t) => `We received your application — ${t}`,
    greeting: (n) => `Dear ${n},`,
    body: (t) => `Thank you for applying for ${t} at Timor Plaza. Our HR team has received your application and will contact you if your profile matches the role.`,
    sign: "Timor Plaza — Human Resources",
  },
  tet: {
    subject: (t) => `Ami simu ona ita-nia aplikasaun — ${t}`,
    greeting: (n) => `Maun/Mana ${n},`,
    body: (t) => `Obrigadu tanba aplika ba ${t} iha Timor Plaza. Ami-nia ekipa Rekursu Umanu simu ona ita-nia aplikasaun no sei kontaktu ita se ita-nia perfíl hatán ba vaga ne'e.`,
    sign: "Timor Plaza — Rekursu Umanu",
  },
  pt: {
    subject: (t) => `Recebemos a sua candidatura — ${t}`,
    greeting: (n) => `Caro(a) ${n},`,
    body: (t) => `Obrigado por se candidatar a ${t} no Timor Plaza. A nossa equipa de Recursos Humanos recebeu a sua candidatura e entrará em contacto caso o seu perfil corresponda à vaga.`,
    sign: "Timor Plaza — Recursos Humanos",
  },
  id: {
    subject: (t) => `Lamaran Anda telah kami terima — ${t}`,
    greeting: (n) => `Yth. ${n},`,
    body: (t) => `Terima kasih telah melamar posisi ${t} di Timor Plaza. Tim HR kami telah menerima lamaran Anda dan akan menghubungi Anda jika profil Anda sesuai dengan posisi tersebut.`,
    sign: "Timor Plaza — Sumber Daya Manusia",
  },
};

// ─── Applicant status updates (localized) ────────────────────────────────────

type NotifiableStatus = "INTERVIEW" | "OFFERED" | "REJECTED";
export const NOTIFIABLE_STATUSES: readonly string[] = ["INTERVIEW", "OFFERED", "REJECTED"];

const STATUS_COPY: Record<Loc, Record<NotifiableStatus, { subject: string; body: string }>> = {
  en: {
    INTERVIEW: { subject: "Interview invitation — {role}", body: "We would like to invite you to an interview for {role}. Our HR team will contact you shortly with the details." },
    OFFERED: { subject: "Your application — {role}", body: "Congratulations! We are pleased to move forward with you for {role}. Our HR team will contact you with the offer details." },
    REJECTED: { subject: "Your application — {role}", body: "Thank you for your interest in {role}. After careful consideration we will not be moving forward with your application at this time. We will keep your details in mind for future openings." },
  },
  tet: {
    INTERVIEW: { subject: "Konvite ba entrevista — {role}", body: "Ami hakarak konvida ita ba entrevista ba {role}. Ami-nia ekipa Rekursu Umanu sei kontaktu ita lalais ho detalle sira." },
    OFFERED: { subject: "Ita-nia aplikasaun — {role}", body: "Parabéns! Ami kontente atu kontinua ho ita ba {role}. Ami-nia ekipa Rekursu Umanu sei kontaktu ita ho detalle ba oferta." },
    REJECTED: { subject: "Ita-nia aplikasaun — {role}", body: "Obrigadu tanba ita-nia interese ba {role}. Depois konsiderasaun ne'ebé di'ak, ami la bele kontinua ho ita-nia aplikasaun iha tempu ida ne'e. Ami sei hanoin ita ba vaga seluk iha futuru." },
  },
  pt: {
    INTERVIEW: { subject: "Convite para entrevista — {role}", body: "Gostaríamos de o(a) convidar para uma entrevista para {role}. A nossa equipa de Recursos Humanos entrará em contacto em breve com os detalhes." },
    OFFERED: { subject: "A sua candidatura — {role}", body: "Parabéns! Temos o prazer de avançar consigo para {role}. A nossa equipa de Recursos Humanos entrará em contacto com os detalhes da proposta." },
    REJECTED: { subject: "A sua candidatura — {role}", body: "Obrigado pelo seu interesse em {role}. Após cuidadosa análise, não daremos seguimento à sua candidatura neste momento. Manteremos os seus dados em conta para futuras vagas." },
  },
  id: {
    INTERVIEW: { subject: "Undangan wawancara — {role}", body: "Kami ingin mengundang Anda untuk wawancara posisi {role}. Tim HR kami akan segera menghubungi Anda dengan detailnya." },
    OFFERED: { subject: "Lamaran Anda — {role}", body: "Selamat! Kami senang melanjutkan proses dengan Anda untuk posisi {role}. Tim HR kami akan menghubungi Anda dengan rincian penawaran." },
    REJECTED: { subject: "Lamaran Anda — {role}", body: "Terima kasih atas minat Anda pada posisi {role}. Setelah pertimbangan matang, kami belum dapat melanjutkan lamaran Anda saat ini. Data Anda akan kami simpan untuk lowongan mendatang." },
  },
};

/** E-mail for the statuses worth telling an applicant about; null for internal-only statuses. */
export function applicantStatusEmail(
  locale: string,
  status: string,
  input: { fullName: string; vacancyTitle?: string | null },
): MailContent | null {
  if (!NOTIFIABLE_STATUSES.includes(status)) return null;
  const loc = (locale in CONFIRMATION ? locale : "en") as Loc;
  const c = CONFIRMATION[loc];
  const copy = STATUS_COPY[loc][status as NotifiableStatus];
  const role = input.vacancyTitle ?? "Timor Plaza";
  const body = copy.body.replaceAll("{role}", role);
  return {
    subject: oneLine(copy.subject.replaceAll("{role}", role)),
    text: `${c.greeting(input.fullName)}\n\n${body}\n\n${c.sign}\n`,
    html: `<!doctype html><html><body style="font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f172a;max-width:600px"><p>${escapeHtml(c.greeting(input.fullName))}</p><p>${escapeHtml(body)}</p><p style="color:#475569">${escapeHtml(c.sign)}</p></body></html>`,
  };
}

export function applicantConfirmation(
  locale: string,
  input: { fullName: string; vacancyTitle?: string | null },
): MailContent {
  const c = CONFIRMATION[(locale in CONFIRMATION ? locale : "en") as Loc];
  const target = input.vacancyTitle ?? (locale === "pt" ? "o nosso Banco de Talentos" : locale === "id" ? "Bank Talenta kami" : locale === "tet" ? "ami-nia Bankun Talentu" : "our Talent Pool");
  const text = `${c.greeting(input.fullName)}\n\n${c.body(target)}\n\n${c.sign}\n`;
  const html = `<!doctype html><html><body style="font-family:system-ui,Segoe UI,Arial,sans-serif;color:#0f172a;max-width:600px"><p>${escapeHtml(c.greeting(input.fullName))}</p><p>${escapeHtml(c.body(target))}</p><p style="color:#475569">${escapeHtml(c.sign)}</p></body></html>`;
  return { subject: oneLine(c.subject(target)), text, html };
}

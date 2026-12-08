import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { getMailEnv } from "@/lib/env";

export interface SendResult {
  sent: boolean;
  reason?: string;
}

// ─── E-mail (SMTP) ───────────────────────────────────────────────────────────

let transport: Transporter | null | undefined;
let warned = false;

function getTransport(): Transporter | null {
  if (transport !== undefined) return transport;
  const env = getMailEnv();
  transport = env.SMTP_HOST
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? "" } : undefined,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      })
    : null;
  return transport;
}

export interface MailInput {
  to: string | string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

/** Sends via SMTP. With no SMTP_HOST configured it logs once and reports `sent: false`. */
export async function sendMail(input: MailInput): Promise<SendResult> {
  const t = getTransport();
  if (!t) {
    if (!warned) {
      warned = true;
      console.warn("[notify] SMTP_HOST is not set: e-mail notifications are disabled");
    }
    return { sent: false, reason: "smtp-not-configured" };
  }
  try {
    await t.sendMail({
      from: getMailEnv().MAIL_FROM,
      to: input.to,
      replyTo: input.replyTo,
      // CR/LF in headers would allow header injection.
      subject: input.subject.replace(/[\r\n]+/g, " ").slice(0, 200),
      text: input.text,
      html: input.html,
    });
    return { sent: true };
  } catch (error) {
    console.error("[notify] e-mail failed:", error);
    return { sent: false, reason: "smtp-error" };
  }
}

// ─── Telegram ────────────────────────────────────────────────────────────────

/** Plain-text message to the configured chat (no parse_mode ⇒ no markup injection). */
export async function sendTelegram(text: string): Promise<SendResult> {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId } = getMailEnv();
  if (!token || !chatId) return { sent: false, reason: "telegram-not-configured" };
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 3500), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      console.error("[notify] telegram responded", response.status);
      return { sent: false, reason: `telegram-${response.status}` };
    }
    return { sent: true };
  } catch (error) {
    console.error("[notify] telegram failed:", (error as Error).name);
    return { sent: false, reason: "telegram-error" };
  }
}

import "server-only";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getEnv, getMailEnv } from "@/lib/env";
import {
  applicantConfirmation,
  applicationAlert,
  applicationTelegram,
  inquiryAlert,
  inquiryTelegram,
  type ApplicationAlert,
  type InquiryAlert,
} from "./templates";
import { sendMail, sendTelegram } from "./transports";

/**
 * Notification hub. Callers do `after(() => notifyX(...))` so the visitor's
 * response is never delayed, and every function swallows its own errors.
 *
 * Switches live in the `notifications` SiteSetting (editable in Admin → Settings):
 *   { emailEnabled, telegramEnabled, hrEmail?, inquiryEmail? }
 * No inbox is invented: `inquiryEmail` must be set by an admin; until then
 * inquiries only trigger Telegram (if enabled) and appear in the admin inbox.
 */

const settingsSchema = z.object({
  emailEnabled: z.boolean().default(true),
  telegramEnabled: z.boolean().default(false),
  hrEmail: z.string().email().optional().catch(undefined),
  inquiryEmail: z.string().email().optional().catch(undefined),
});

async function getSettings() {
  try {
    const row = await getDb().siteSetting.findUnique({ where: { key: "notifications" } });
    return settingsSchema.parse(row?.valueJson ?? {});
  } catch (error) {
    console.error("[notify] could not read settings, using defaults:", error);
    return settingsSchema.parse({});
  }
}

const adminUrl = (path: string) => `${getEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")}/admin${path}`;

/** New contact / leasing / booking enquiry → staff. Leasing leads and urgent items also go to Telegram. */
export async function notifyNewInquiry(
  inquiry: Omit<InquiryAlert, "adminUrl">,
): Promise<void> {
  try {
    const settings = await getSettings();
    const alert: InquiryAlert = { ...inquiry, adminUrl: adminUrl(`/inquiries/${inquiry.id}`) };

    const jobs: Promise<unknown>[] = [];
    if (settings.emailEnabled && settings.inquiryEmail) {
      const mail = inquiryAlert(alert);
      jobs.push(sendMail({ to: settings.inquiryEmail, replyTo: inquiry.email, ...mail }));
    }
    if (settings.telegramEnabled && (inquiry.type === "LEASING" || inquiry.isUrgent)) {
      jobs.push(sendTelegram(inquiryTelegram(alert)));
    }
    await Promise.allSettled(jobs);
  } catch (error) {
    console.error("[notify] notifyNewInquiry failed:", error);
  }
}

/** New job application → HR, plus a localized confirmation to the applicant. */
export async function notifyNewApplication(
  application: Omit<ApplicationAlert, "adminUrl"> & { locale: string },
): Promise<void> {
  try {
    const settings = await getSettings();
    const alert: ApplicationAlert = {
      ...application,
      adminUrl: adminUrl(`/careers/applications/${application.id}`),
    };

    const jobs: Promise<unknown>[] = [];
    if (settings.emailEnabled) {
      const hrEmail = settings.hrEmail ?? getMailEnv().HR_NOTIFY_EMAIL;
      jobs.push(sendMail({ to: hrEmail, replyTo: application.email, ...applicationAlert(alert) }));
      jobs.push(
        sendMail({
          to: application.email,
          ...applicantConfirmation(application.locale, {
            fullName: application.fullName,
            vacancyTitle: application.vacancyTitle,
          }),
        }),
      );
    }
    if (settings.telegramEnabled) jobs.push(sendTelegram(applicationTelegram(alert)));
    await Promise.allSettled(jobs);
  } catch (error) {
    console.error("[notify] notifyNewApplication failed:", error);
  }
}

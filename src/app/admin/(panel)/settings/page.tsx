import type { Metadata } from "next";
import { AddressCard } from "@/components/admin/settings/address-card";
import { ContactCard } from "@/components/admin/settings/contact-card";
import { HeroCard } from "@/components/admin/settings/hero-card";
import { HoursCard } from "@/components/admin/settings/hours-card";
import { LocalizationCard } from "@/components/admin/settings/localization-card";
import { NotificationsCard } from "@/components/admin/settings/notifications-card";
import { resolveSetting } from "@/components/admin/settings/resolve";
import { SocialCard } from "@/components/admin/settings/social-card";
import { VideosCard } from "@/components/admin/settings/videos-card";
import { PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { DILI_TIME_ZONE } from "@/lib/format";
import { defaultLocale, locales } from "@/i18n/routing";
import { listSettings } from "@/server/admin/settings";

export const metadata: Metadata = { title: "Settings" };

const SECTIONS = [
  ["contact", "Contact"],
  ["address", "Address"],
  ["social", "Social"],
  ["hours", "Opening hours"],
  ["videos", "Videos"],
  ["hero", "Home hero"],
  ["notifications", "Notifications"],
  ["localization", "Languages"],
] as const;

export default async function SettingsPage() {
  await requirePagePermission("settings:read");
  const rows = (await listSettings()).map((r) => ({ key: r.key, value: r.value as unknown, updatedAt: r.updatedAt }));

  const contact = resolveSetting("contact", rows);
  const address = resolveSetting("address", rows);
  const social = resolveSetting("social", rows);
  const hours = resolveSetting("openingHours", rows);
  const videos = resolveSetting("videos", rows);
  const hero = resolveSetting("hero", rows);
  const notifications = resolveSetting("notifications", rows);

  return (
    <>
      <PageHeader
        title="Site settings"
        description="Contact details, hours and other facts shown on the public website. Each card saves on its own, and every change is recorded in the audit log."
      />

      <nav aria-label="Settings sections" className="mb-6 flex flex-wrap gap-2">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:bg-line/60">
            {label}
          </a>
        ))}
      </nav>

      <div className="max-w-4xl space-y-6">
        <ContactCard initial={contact.value} meta={contact.meta} />
        <AddressCard initial={address.value} meta={address.meta} />
        <SocialCard initial={social.value} meta={social.meta} />
        <HoursCard initial={hours.value} meta={hours.meta} />
        <VideosCard initial={videos.value} meta={videos.meta} />
        <HeroCard initial={hero.value} meta={hero.meta} />
        <NotificationsCard initial={notifications.value} meta={notifications.meta} />
        <LocalizationCard defaultLocale={defaultLocale} locales={locales} timeZone={DILI_TIME_ZONE} currency="USD" />
      </div>
    </>
  );
}

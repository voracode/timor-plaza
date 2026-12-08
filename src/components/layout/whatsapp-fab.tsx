import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getPublicSettings } from "@/server/public/settings";

/** Floating one-tap link to the WhatsApp concierge (number comes from the site settings). */
export async function WhatsappFab() {
  const [t, settings] = await Promise.all([getTranslations("Whatsapp"), getPublicSettings()]);
  const digits = settings.contact.whatsapp.replace(/\D/g, "");

  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("label")}
      className="fixed right-4 bottom-4 z-30 flex size-14 items-center justify-center rounded-full bg-emerald text-slate-deep shadow-lg shadow-emerald/30 transition-transform hover:scale-105 sm:right-6 sm:bottom-6"
    >
      <MessageCircle className="size-7" aria-hidden />
    </a>
  );
}

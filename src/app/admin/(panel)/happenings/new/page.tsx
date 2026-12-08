import type { Metadata } from "next";
import { EventForm } from "@/components/admin/happenings/event-form";
import { PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { listCategories } from "@/server/admin/buildings";

export const metadata: Metadata = { title: "New event, promo or news" };

export default async function NewHappeningPage() {
  await requirePagePermission("content:create");
  const categories = await listCategories("EVENT");

  return (
    <>
      <PageHeader title="New event, promo or news" back={{ href: "/admin/happenings", label: "Events, promos & news" }} description="Save as a draft first; publish when it is ready." />
      <EventForm categories={categories.map((c) => ({ id: c.id, nameEn: c.nameEn }))} />
    </>
  );
}

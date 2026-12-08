import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventForm } from "@/components/admin/happenings/event-form";
import { toEventFormData } from "@/components/admin/happenings/types";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { ApiError } from "@/lib/http/errors";
import { listCategories } from "@/server/admin/buildings";
import { getEvent } from "@/server/admin/events";

export const metadata: Metadata = { title: "Edit event, promo or news" };

export default async function EditHappeningPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("content:read");
  const { id } = await params;

  const event = await getEvent(id).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const categories = await listCategories("EVENT");

  return (
    <>
      <PageHeader
        title={event.titleEn}
        back={{ href: "/admin/happenings", label: "Events, promos & news" }}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={event.status} />
            <span className="font-mono text-xs">/{event.slug}</span>
          </span>
        }
      />
      <EventForm event={toEventFormData(event)} categories={categories.map((c) => ({ id: c.id, nameEn: c.nameEn }))} />
    </>
  );
}

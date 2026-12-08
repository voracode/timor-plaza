import type { Metadata } from "next";
import { MovieForm } from "@/components/admin/happenings/movie-form";
import { PageHeader } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";

export const metadata: Metadata = { title: "New movie" };

export default async function NewMoviePage() {
  await requirePagePermission("cinema:manage");

  return (
    <>
      <PageHeader title="New movie" back={{ href: "/admin/happenings/cinema", label: "Cinema" }} description="Create the movie first; you can add showtimes right after." />
      <MovieForm />
    </>
  );
}

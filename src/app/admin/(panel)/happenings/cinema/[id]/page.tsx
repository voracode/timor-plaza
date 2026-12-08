import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MovieForm } from "@/components/admin/happenings/movie-form";
import { ShowtimesManager } from "@/components/admin/happenings/showtimes-manager";
import { toMovieFormData, toShowtimeRows } from "@/components/admin/happenings/types";
import { PageHeader, StatusBadge, humanize } from "@/components/admin/ui";
import { requirePagePermission } from "@/lib/auth-guards";
import { ApiError } from "@/lib/http/errors";
import { getMovie } from "@/server/admin/cinema";

export const metadata: Metadata = { title: "Edit movie" };

export default async function EditMoviePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("content:read");
  const { id } = await params;

  const movie = await getMovie(id).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });

  return (
    <>
      <PageHeader
        title={movie.title}
        back={{ href: "/admin/happenings/cinema", label: "Cinema" }}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={movie.status} label={humanize(movie.status)} />
            <span className="font-mono text-xs">/{movie.slug}</span>
          </span>
        }
      />
      <MovieForm movie={toMovieFormData(movie)} />
      <ShowtimesManager movieId={movie.id} showtimes={toShowtimeRows(movie)} nowIso={new Date().toISOString()} />
    </>
  );
}

"use client";

import { Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminApiError, adminFetch, errorMessage } from "@/components/admin/api";
import { isoToDiliInput } from "@/components/admin/dili-datetime";
import { ImageUpload } from "@/components/admin/image-upload";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { FormActions, FormSection, humanize } from "@/components/admin/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { MOVIE_STATUSES, type MovieFormData, type MovieStatus } from "./types";

interface MovieState {
  title: string;
  status: MovieStatus;
  synopsis: string;
  genre: string;
  durationMin: string;
  rating: string;
  trailerUrl: string;
  /** "YYYY-MM-DD" (Dili) */
  releaseDate: string;
  posterUrl: string | null;
}

function initialState(movie?: MovieFormData): MovieState {
  return {
    title: movie?.title ?? "",
    status: movie?.status ?? "COMING_SOON",
    synopsis: movie?.synopsis ?? "",
    genre: movie?.genre ?? "",
    durationMin: movie?.durationMin ?? "",
    rating: movie?.rating ?? "",
    trailerUrl: movie?.trailerUrl ?? "",
    releaseDate: isoToDiliInput(movie?.releaseDate).slice(0, 10),
    posterUrl: movie?.posterUrl ?? null,
  };
}

export function MovieForm({ movie }: { movie?: MovieFormData }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const canWrite = useCan()("cinema:manage");
  const isEdit = Boolean(movie);

  const [s, setS] = useState<MovieState>(() => initialState(movie));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState<AdminApiError | null>(null);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const busy = saving || deleting;

  const set = <K extends keyof MovieState>(key: K, value: MovieState[K]) => setS((prev) => ({ ...prev, [key]: value }));
  const err = (name: string): string | null => localErrors[name] ?? apiError?.fieldError(name) ?? null;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy || !canWrite) return;
    setApiError(null);
    setFormError(null);

    const errors: Record<string, string> = {};
    if (!s.title.trim()) errors.title = "A title is required";
    let duration: number | null = null;
    if (s.durationMin.trim()) {
      duration = Number(s.durationMin);
      if (!Number.isInteger(duration) || duration < 1 || duration > 600) errors.durationMin = "Whole minutes between 1 and 600";
    }
    if (Object.keys(errors).length) {
      setLocalErrors(errors);
      setFormError("Some fields need attention. They are marked below.");
      return;
    }
    setLocalErrors({});

    const body = {
      title: s.title,
      status: s.status,
      synopsis: s.synopsis,
      genre: s.genre,
      rating: s.rating,
      durationMin: duration,
      trailerUrl: s.trailerUrl.trim() || null,
      posterUrl: s.posterUrl,
      releaseDate: s.releaseDate ? `${s.releaseDate}T00:00` : null,
    };

    setSaving(true);
    try {
      if (movie) {
        await adminFetch(`/api/admin/movies/${movie.id}`, { method: "PATCH", body });
        toast.success("Saved");
        router.refresh();
      } else {
        const created = await adminFetch<{ id: string }>("/api/admin/movies", { method: "POST", body });
        toast.success("Movie created. Add its showtimes next.");
        router.push(`/admin/happenings/cinema/${created.id}`);
      }
    } catch (error) {
      if (error instanceof AdminApiError) {
        setApiError(error);
        setFormError(Object.keys(error.fields).length ? "Some fields need attention. They are marked below." : error.message);
      } else {
        setFormError(errorMessage(error));
      }
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!movie || busy) return;
    const ok = await confirm({
      title: `Delete "${movie.title}"?`,
      description: "The movie and all of its showtimes are removed from the site. This cannot be undone.",
      danger: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await adminFetch(`/api/admin/movies/${movie.id}`, { method: "DELETE" });
      toast.success("Deleted");
      router.push("/admin/happenings/cinema");
    } catch (error) {
      toast.error(errorMessage(error));
      setDeleting(false);
    }
  }

  return (
    <form onSubmit={save} noValidate>
      {!canWrite ? (
        <div className="mb-6">
          <FormMessage kind="error">You have view-only access to the cinema schedule.</FormMessage>
        </div>
      ) : null}

      <fieldset disabled={!canWrite || busy} className="min-w-0">
        <legend className="sr-only">{isEdit ? "Edit movie" : "New movie"}</legend>

        <FormSection title="Movie" description="Shown on the Cinema page of the public site.">
          <Field id="title" label="Title" required error={err("title")} className="sm:col-span-2">
            <Input id="title" value={s.title} maxLength={200} onChange={(e) => set("title", e.target.value)} aria-invalid={Boolean(err("title"))} />
          </Field>
          <Field id="status" label="Status" required error={err("status")}>
            <Select id="status" value={s.status} onChange={(e) => set("status", e.target.value as MovieStatus)}>
              {MOVIE_STATUSES.map((v) => (
                <option key={v} value={v}>
                  {humanize(v)}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="releaseDate" label="Release date" error={err("releaseDate")}>
            <Input id="releaseDate" type="date" value={s.releaseDate} onChange={(e) => set("releaseDate", e.target.value)} aria-invalid={Boolean(err("releaseDate"))} />
          </Field>
          <Field id="genre" label="Genre" hint="e.g. Action, Drama" error={err("genre")}>
            <Input id="genre" value={s.genre} maxLength={80} onChange={(e) => set("genre", e.target.value)} aria-invalid={Boolean(err("genre"))} />
          </Field>
          <Field id="rating" label="Rating" hint="e.g. PG-13" error={err("rating")}>
            <Input id="rating" value={s.rating} maxLength={10} onChange={(e) => set("rating", e.target.value)} aria-invalid={Boolean(err("rating"))} />
          </Field>
          <Field id="durationMin" label="Duration (minutes)" error={err("durationMin")}>
            <Input id="durationMin" type="number" inputMode="numeric" min={1} max={600} step={1} value={s.durationMin} onChange={(e) => set("durationMin", e.target.value)} aria-invalid={Boolean(err("durationMin"))} />
          </Field>
          <Field id="trailerUrl" label="Trailer (YouTube link)" error={err("trailerUrl")}>
            <Input id="trailerUrl" type="url" inputMode="url" value={s.trailerUrl} maxLength={300} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => set("trailerUrl", e.target.value)} aria-invalid={Boolean(err("trailerUrl"))} />
          </Field>
          <Field id="synopsis" label="Synopsis" error={err("synopsis")} className="sm:col-span-2">
            <Textarea id="synopsis" value={s.synopsis} maxLength={4000} rows={5} onChange={(e) => set("synopsis", e.target.value)} aria-invalid={Boolean(err("synopsis"))} />
          </Field>
        </FormSection>

        <FormSection title="Poster" description="Portrait poster, 2:3 works best.">
          <div>
            <ImageUpload purpose="event-poster" label="Poster" value={s.posterUrl} onChange={(url) => set("posterUrl", url)} aspect="aspect-[2/3]" disabled={!canWrite || busy} />
            {err("posterUrl") ? <p className="mt-1 text-xs font-medium text-crimson-ink">{err("posterUrl")}</p> : null}
          </div>
        </FormSection>
      </fieldset>

      {formError ? (
        <div className="mt-6">
          <FormMessage kind="error">{formError}</FormMessage>
        </div>
      ) : null}

      <FormActions>
        {isEdit && canWrite ? (
          <Button variant="ghost" onClick={remove} disabled={busy} className="mr-auto text-crimson-ink hover:bg-crimson/10">
            {deleting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
            Delete movie
          </Button>
        ) : null}
        <Link href="/admin/happenings/cinema" className={buttonVariants({ variant: "outline" })}>
          {canWrite ? "Cancel" : "Back"}
        </Link>
        {canWrite ? (
          <Button type="submit" disabled={busy}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create movie"}
          </Button>
        ) : null}
      </FormActions>
    </form>
  );
}

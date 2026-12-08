import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { deletePublicFileByUrl } from "@/lib/storage";
import type {
  movieCreateSchema,
  movieUpdateSchema,
  pageQuerySchema,
  showtimeCreateSchema,
  showtimeUpdateSchema,
} from "@/lib/validation/admin";
import { compact, containsAny, paging, toPage, uniqueSlug, type AdminCtx } from "./context";

export async function listMovies(query: z.infer<typeof pageQuerySchema> & { status?: "NOW_SHOWING" | "COMING_SOON" }) {
  const where: Prisma.MovieWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...containsAny(query.q, ["title", "genre"] as const),
  };
  const db = getDb();
  const [items, total] = await Promise.all([
    db.movie.findMany({
      where,
      orderBy: [{ status: "asc" }, { title: "asc" }],
      include: { _count: { select: { showtimes: true } } },
      ...paging(query),
    }),
    db.movie.count({ where }),
  ]);
  return toPage(items, total, query);
}

export async function getMovie(id: string) {
  const movie = await getDb().movie.findUnique({
    where: { id },
    include: { showtimes: { orderBy: { startsAt: "asc" } } },
  });
  if (!movie) throw Errors.notFound("Movie");
  return movie;
}

export async function createMovie(ctx: AdminCtx, input: z.infer<typeof movieCreateSchema>) {
  return getDb().$transaction(async (tx) => {
    const slug = input.slug ?? (await uniqueSlug(input.title, async (s) => !!(await tx.movie.findUnique({ where: { slug: s }, select: { id: true } })), "movie"));
    const movie = await tx.movie.create({ data: { ...input, slug } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "CREATE", entityType: "Movie", entityId: movie.id, after: movie, meta: ctx.meta });
    return movie;
  });
}

export async function updateMovie(ctx: AdminCtx, id: string, input: z.infer<typeof movieUpdateSchema>) {
  const data = compact(input);
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");

  const result = await getDb().$transaction(async (tx) => {
    const before = await tx.movie.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Movie");
    const after = await tx.movie.update({ where: { id }, data });
    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: input.status && input.status !== before.status ? "STATUS_CHANGE" : "UPDATE",
      entityType: "Movie",
      entityId: id,
      before,
      after,
      meta: ctx.meta,
    });
    return { before, after };
  });
  if (input.posterUrl !== undefined && result.before.posterUrl !== result.after.posterUrl) {
    await deletePublicFileByUrl(result.before.posterUrl);
  }
  return result.after;
}

export async function deleteMovie(ctx: AdminCtx, id: string) {
  const removed = await getDb().$transaction(async (tx) => {
    const before = await tx.movie.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Movie");
    await tx.movie.delete({ where: { id } }); // showtimes cascade
    await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "Movie", entityId: id, before, meta: ctx.meta });
    return before;
  });
  await deletePublicFileByUrl(removed.posterUrl);
}

// ─── Showtimes (UTC in the DB, entered and shown in Asia/Dili, priced in USD) ─

export async function createShowtime(ctx: AdminCtx, movieId: string, input: z.infer<typeof showtimeCreateSchema>) {
  return getDb().$transaction(async (tx) => {
    if (!(await tx.movie.findUnique({ where: { id: movieId }, select: { id: true } }))) throw Errors.notFound("Movie");
    const showtime = await tx.showtime.create({
      data: { ...input, movieId, ticketPriceUsd: new Prisma.Decimal(input.ticketPriceUsd) },
    });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "CREATE", entityType: "Showtime", entityId: showtime.id, after: showtime, meta: ctx.meta });
    return showtime;
  });
}

export async function updateShowtime(ctx: AdminCtx, id: string, input: z.infer<typeof showtimeUpdateSchema>) {
  const { ticketPriceUsd, ...rest } = input;
  const data = { ...compact(rest), ...(ticketPriceUsd !== undefined ? { ticketPriceUsd: new Prisma.Decimal(ticketPriceUsd) } : {}) };
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");

  return getDb().$transaction(async (tx) => {
    const before = await tx.showtime.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Showtime");
    const after = await tx.showtime.update({ where: { id }, data });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "UPDATE", entityType: "Showtime", entityId: id, before, after, meta: ctx.meta });
    return after;
  });
}

export async function deleteShowtime(ctx: AdminCtx, id: string) {
  await getDb().$transaction(async (tx) => {
    const before = await tx.showtime.findUnique({ where: { id } });
    if (!before) throw Errors.notFound("Showtime");
    await tx.showtime.delete({ where: { id } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "Showtime", entityId: id, before, meta: ctx.meta });
  });
}

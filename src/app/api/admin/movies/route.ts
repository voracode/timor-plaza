import { z } from "zod";
import { adminRoute, created, parseQuery } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { movieCreateSchema, pageQuerySchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { createMovie, listMovies } from "@/server/admin/cinema";

const listSchema = pageQuerySchema.extend({ status: z.enum(["NOW_SHOWING", "COMING_SOON"]).optional() });

export const GET = adminRoute("content:read", async ({ req }) => listMovies(parseQuery(req, listSchema)));

export const POST = adminRoute("cinema:manage", async ({ req, user }) =>
  created(await createMovie(adminCtx(user, req), await readJson(req, movieCreateSchema))),
);

import { adminRoute, created, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { showtimeCreateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { createShowtime } from "@/server/admin/cinema";

/** Body: { startsAt: "2026-12-12T19:30" (Dili time) | ISO, hallName, ticketPriceUsd } */
export const POST = adminRoute<IdParams>("cinema:manage", async ({ req, ctx, user }) =>
  created(await createShowtime(adminCtx(user, req), await paramId(ctx), await readJson(req, showtimeCreateSchema))),
);

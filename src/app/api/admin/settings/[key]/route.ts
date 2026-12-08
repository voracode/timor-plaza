import { adminRoute } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { z } from "zod";
import { adminCtx } from "@/server/admin/context";
import { getSetting, updateSetting } from "@/server/admin/settings";

type Ctx = { params: Promise<{ key: string }> };

export const GET = adminRoute<Ctx>("settings:read", async ({ ctx }) => getSetting((await ctx.params).key));

/** Body: the new value for this key (validated against that key's own schema). */
export const PUT = adminRoute<Ctx>("settings:update", async ({ req, ctx, user }) =>
  updateSetting(adminCtx(user, req), (await ctx.params).key, await readJson(req, z.unknown())),
);

import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { applicationUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { getApplication, updateApplication } from "@/server/admin/careers";

export const GET = adminRoute<IdParams>("application:read", async ({ ctx }) => getApplication(await paramId(ctx)));

/** Body: { status?, hrNotes?, notifyApplicant? } — `notifyApplicant` also e-mails them (INTERVIEW / OFFERED / REJECTED). */
export const PATCH = adminRoute<IdParams>("application:update", async ({ req, ctx, user }) =>
  updateApplication(adminCtx(user, req), await paramId(ctx), await readJson(req, applicationUpdateSchema)),
);

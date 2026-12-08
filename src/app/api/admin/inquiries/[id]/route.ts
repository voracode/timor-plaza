import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { readJson } from "@/lib/http/request";
import { inquiryUpdateSchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { getInquiry, updateInquiry } from "@/server/admin/inbox";

const READ = ["inquiry:read", "leasingInquiry:read"] as const;
const WRITE = ["inquiry:update", "leasingInquiry:update"] as const;

export const GET = adminRoute<IdParams>(READ, async ({ req, ctx, user }) =>
  getInquiry(adminCtx(user, req), await paramId(ctx)),
);

// Body may carry status / leadStage / assignedToId / internalNotes / isUrgent.
// The service requires the update permission that matches the inquiry's own type.
export const PATCH = adminRoute<IdParams>(WRITE, async ({ req, ctx, user }) =>
  updateInquiry(adminCtx(user, req), await paramId(ctx), await readJson(req, inquiryUpdateSchema)),
);

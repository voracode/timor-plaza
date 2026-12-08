import { adminRoute, parseQuery } from "@/lib/http/admin-route";
import { inquiryListQuerySchema } from "@/lib/validation/admin";
import { adminCtx } from "@/server/admin/context";
import { listInquiries } from "@/server/admin/inbox";

// Either module's permission opens the route; the service then returns only the
// inquiry types the caller's role may see (general inbox vs. leasing CRM).
export const GET = adminRoute(["inquiry:read", "leasingInquiry:read"], async ({ req, user }) =>
  listInquiries(adminCtx(user, req), parseQuery(req, inquiryListQuerySchema)),
);

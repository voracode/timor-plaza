import { adminRoute, parseQuery } from "@/lib/http/admin-route";
import { subscriberListQuerySchema } from "@/lib/validation/admin";
import { listSubscribers } from "@/server/admin/newsletter";

export const GET = adminRoute("newsletter:read", async ({ req }) => listSubscribers(parseQuery(req, subscriberListQuerySchema)));

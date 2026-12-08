import { adminRoute } from "@/lib/http/admin-route";
import { listSettings } from "@/server/admin/settings";

export const GET = adminRoute("settings:read", async () => ({ settings: await listSettings() }));

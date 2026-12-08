import { adminRoute } from "@/lib/http/admin-route";
import { listBuildings } from "@/server/admin/buildings";

/** Precinct buildings with their floors and tenant / space counts. */
export const GET = adminRoute("directory:read", async () => listBuildings());

import { Errors } from "@/lib/http/errors";
import { adminRoute } from "@/lib/http/admin-route";
import { readMultipart } from "@/lib/http/request";
import { adminCtx } from "@/server/admin/context";
import { bulkTenantLogos } from "@/server/admin/tenants";

const MAX_REQUEST_BYTES = 60 * 1024 * 1024;

/**
 * Bulk Logo Uploader. POST multipart with any number of `files` parts: images
 * and/or .zip archives of images. Each file is matched to a tenant by its file
 * name (`burger-king.svg` → slug `burger-king`). Returns which tenants were
 * updated and which files were skipped, and why.
 */
export const POST = adminRoute("logo:upload", async ({ req, user }) => {
  const form = await readMultipart(req, MAX_REQUEST_BYTES);
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) throw Errors.validation({ files: ["Attach at least one image or ZIP file"] });
  if (files.length > 250) throw Errors.badRequest("Too many files in one request");
  return bulkTenantLogos(adminCtx(user, req), files);
});

import { Errors } from "@/lib/http/errors";
import { adminRoute, paramId, type IdParams } from "@/lib/http/admin-route";
import { formFile, readMultipart } from "@/lib/http/request";
import { IMAGE_MAX_BYTES } from "@/lib/upload-validation";
import { adminCtx } from "@/server/admin/context";
import { setTenantLogo } from "@/server/admin/tenants";

/** POST multipart `file` (.svg/.png/.webp/.jpg, ≤ 5 MB) → replaces the tenant's logo. */
export const POST = adminRoute<IdParams>("logo:upload", async ({ req, ctx, user }) => {
  const id = await paramId(ctx);
  const form = await readMultipart(req, IMAGE_MAX_BYTES + 1024 * 1024);
  const file = formFile(form, "file");
  if (!file) throw Errors.validation({ file: ["No file was uploaded"] });
  return setTenantLogo(adminCtx(user, req), id, file);
});

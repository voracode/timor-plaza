import { adminRoute, attachment, paramId, type IdParams } from "@/lib/http/admin-route";
import { adminCtx } from "@/server/admin/context";
import { downloadResume } from "@/server/admin/careers";

/**
 * Authenticated résumé download — the only door to the private bucket.
 * Requires application:download (HR_RECRUITER, SUPER_ADMIN); every call is
 * written to the audit log (action DOWNLOAD) before the file is returned.
 */
export const GET = adminRoute<IdParams>("application:download", async ({ req, ctx, user }) => {
  const file = await downloadResume(adminCtx(user, req), await paramId(ctx));
  return attachment(new Uint8Array(file.body), file.filename, file.contentType);
});

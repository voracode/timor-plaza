import { Errors } from "@/lib/http/errors";
import { route } from "@/lib/http/handler";
import {
  assertSameOrigin,
  formFile,
  getClientIp,
  getUserAgent,
  readMultipart,
} from "@/lib/http/request";
import { enforceRateLimit } from "@/lib/rate-limit";
import { DOCUMENT_MAX_BYTES } from "@/lib/upload-validation";
import { applicationFieldsSchema } from "@/lib/validation/public";
import { applyForJob } from "@/server/services/careers";

// 10 MB résumé + a little headroom for the multipart envelope and text fields.
const MAX_REQUEST_BYTES = DOCUMENT_MAX_BYTES + 1024 * 1024;

/**
 * POST multipart/form-data
 *   fields: fullName, email, phone, consent, [vacancySlug], [departmentInterest],
 *           [coverLetter], [locale], [hp]
 *   file:   resume (.pdf | .docx, max 10 MB)
 * Omit `vacancySlug` to submit to the general Talent Pool.
 */
export const POST = route(async (req) => {
  assertSameOrigin(req);
  const ip = getClientIp(req.headers);
  enforceRateLimit("careers", ip);

  const form = await readMultipart(req, MAX_REQUEST_BYTES);

  const text: Record<string, string> = {};
  for (const [key, value] of form.entries()) if (typeof value === "string") text[key] = value;
  const fields = applicationFieldsSchema.parse(text);

  const resume = formFile(form, "resume");
  if (!resume) throw Errors.validation({ resume: ["Please attach your résumé (PDF or DOCX)"] });

  await applyForJob(fields, resume, { ip, userAgent: getUserAgent(req.headers) });
  return Response.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
});

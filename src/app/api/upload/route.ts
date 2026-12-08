import { z } from "zod";
import { writeAudit, auditMeta } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { adminRoute } from "@/lib/http/admin-route";
import { formFile, formString, getClientIp, readMultipart } from "@/lib/http/request";
import { can, type Permission } from "@/lib/rbac";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getStorage, newStorageKey } from "@/lib/storage";
import { DOCUMENT_MAX_BYTES, validateUpload, type UploadKind } from "@/lib/upload-validation";

// Largest allowed file (a 10 MB floorplan PDF) plus headroom for the multipart envelope.
const MAX_REQUEST_BYTES = DOCUMENT_MAX_BYTES + 1024 * 1024;

/** What the file is for → required permission, validation kind and storage folder. */
const PURPOSES = {
  "tenant-logo": { permission: "logo:upload", kind: "logo", prefix: "tenants/logos" },
  "tenant-gallery": { permission: "tenant:update", kind: "image", prefix: "tenants/gallery" },
  "event-poster": { permission: "content:update", kind: "image", prefix: "events/posters" },
  "event-banner": { permission: "content:update", kind: "image", prefix: "events/banners" },
  "hero-banner": { permission: "content:update", kind: "image", prefix: "hero" },
  "leasing-floorplan": { permission: "leasingSpace:update", kind: "floorplan", prefix: "leasing/floorplans" },
} as const satisfies Record<string, { permission: Permission; kind: UploadKind; prefix: string }>;

const purposeSchema = z.enum(Object.keys(PURPOSES) as [keyof typeof PURPOSES, ...(keyof typeof PURPOSES)[]]);

const ANY_UPLOAD_PERMISSION = [...new Set(Object.values(PURPOSES).map((p) => p.permission))];

/**
 * POST /api/upload  (staff only) — multipart: `file`, `purpose`, optional `label`.
 *
 * Validates by content, stores in the PUBLIC bucket under a random key and
 * returns its URL; the caller then saves that URL on the entity (tenant,
 * event, …) through the matching /api/admin/* endpoint.
 */
export const POST = adminRoute(ANY_UPLOAD_PERMISSION, async ({ req, user }) => {
  enforceRateLimit("adminUpload", getClientIp(req.headers), user.id);

  const form = await readMultipart(req, MAX_REQUEST_BYTES);
  const purpose = purposeSchema.parse(formString(form, "purpose"));
  const rule = PURPOSES[purpose];
  if (!can(user.role, rule.permission)) throw Errors.forbidden();

  const file = formFile(form, "file");
  if (!file) throw Errors.validation({ file: ["No file was uploaded"] });

  const validated = await validateUpload(file, rule.kind);
  const key = newStorageKey(rule.prefix, formString(form, "label") ?? "", validated.ext);

  const storage = getStorage();
  await storage.put({ bucket: "public", key, body: validated.buffer, contentType: validated.contentType });

  await writeAudit(getDb(), {
    actorId: user.id,
    action: "CREATE",
    entityType: "Upload",
    entityId: key,
    after: { purpose, key, size: validated.size, contentType: validated.contentType, originalName: validated.originalName },
    meta: auditMeta(req),
  });

  return Response.json(
    { url: storage.publicUrl(key), key, size: validated.size, contentType: validated.contentType },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
});

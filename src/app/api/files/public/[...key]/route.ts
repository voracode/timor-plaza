import { NextResponse, type NextRequest } from "next/server";
import { getClientIp } from "@/lib/http/request";
import { route } from "@/lib/http/handler";
import { enforceRateLimit } from "@/lib/rate-limit";
import { assertSafeKey, getStorage } from "@/lib/storage";
import { CONTENT_TYPES } from "@/lib/storage/types";

type Ctx = { params: Promise<{ key: string[] }> };

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * GET /api/files/public/<key>  — PUBLIC bucket only (logos, posters, banners).
 *
 * Private files (résumés) have no route here by design; see
 * /api/admin/applications/[id]/resume.
 *
 * Defence in depth for user-uploaded files: an allow-listed Content-Type from
 * the key's extension, `nosniff`, and a CSP with `sandbox` so even an SVG opened
 * directly in a tab cannot run script.
 */
export const GET = route<Ctx>(async (req: NextRequest, { params }) => {
  enforceRateLimit("files", getClientIp(req.headers));

  const key = (await params).key.join("/");
  try {
    assertSafeKey(key);
  } catch {
    return notFound();
  }

  const ext = key.split(".").pop()?.toLowerCase() ?? "";
  const contentType = CONTENT_TYPES[ext];
  // PDFs are only ever public as leasing floorplans.
  const isStrayPdf = ext === "pdf" && !key.startsWith("leasing/");
  if (!contentType || isStrayPdf) return notFound();

  const storage = getStorage();
  if (storage.driver === "s3") {
    // Public objects live on the bucket/CDN; send the browser straight there.
    return NextResponse.redirect(storage.publicUrl(key), 302);
  }

  const object = await storage.get("public", key);
  if (!object) return notFound();

  return new Response(new Uint8Array(object.body), {
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(object.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
      "Cross-Origin-Resource-Policy": "same-site",
    },
  });
});

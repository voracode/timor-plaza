import "server-only";
import { randomBytes } from "node:crypto";
import { getStorageEnv } from "@/lib/env";
import { LocalStorage } from "./local";
import { S3Storage } from "./s3";
import { assertSafeKey, type StorageAdapter } from "./types";

export * from "./types";

let adapter: StorageAdapter | undefined;

/** The configured storage driver (STORAGE_DRIVER=local|s3), created on first use. */
export function getStorage(): StorageAdapter {
  if (adapter) return adapter;

  const env = getStorageEnv();
  adapter =
    env.STORAGE_DRIVER === "s3"
      ? new S3Storage({
          endpoint: env.S3_ENDPOINT,
          region: env.S3_REGION,
          accessKeyId: env.S3_ACCESS_KEY_ID!,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
          publicBucket: env.S3_PUBLIC_BUCKET!,
          privateBucket: env.S3_PRIVATE_BUCKET!,
          publicBaseUrl: env.S3_PUBLIC_BASE_URL,
        })
      : new LocalStorage(env.STORAGE_LOCAL_DIR);
  return adapter;
}

/**
 * The storage key behind a public URL we generated (`/api/files/public/<key>`
 * or `<S3_PUBLIC_BASE_URL>/<key>`), or null for anything else (external links,
 * static `/assets/…` files) — those must never be deleted from storage.
 */
export function publicKeyFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const local = "/api/files/public/";
  let key: string | null = null;
  if (url.startsWith(local)) {
    key = url.slice(local.length);
  } else {
    const base = getStorageEnv().S3_PUBLIC_BASE_URL?.replace(/\/+$/, "");
    if (base && url.startsWith(`${base}/`)) key = url.slice(base.length + 1);
  }
  if (!key) return null;
  try {
    assertSafeKey(key);
    return key;
  } catch {
    return null;
  }
}

/** Best-effort removal of the file behind a public URL (never throws). */
export async function deletePublicFileByUrl(url: string | null | undefined): Promise<void> {
  const key = publicKeyFromUrl(url);
  if (!key) return;
  try {
    await getStorage().delete("public", key);
  } catch (error) {
    console.error("[storage] could not delete", key, error);
  }
}

/**
 * Collision-proof, enumeration-proof storage key:
 *   `tenants/logos/burger-king-9f3a1c7e2b40.svg`
 * `prefix` and `label` must already be safe (slug-like); `ext` comes from the
 * sniffed file type, never from the user's filename.
 */
export function newStorageKey(prefix: string, label: string, ext: string): string {
  const id = randomBytes(8).toString("hex");
  const safeLabel = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${prefix}/${safeLabel ? `${safeLabel}-` : ""}${id}.${ext}`;
}

import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  assertSafeKey,
  contentTypeForKey,
  type Bucket,
  type FetchedObject,
  type PutInput,
  type StorageAdapter,
  type StoredObject,
} from "./types";

/**
 * Filesystem driver for single-VPS deployments:
 *   <root>/public/…   <root>/private/…
 * Mount `root` as a Docker volume. Public files are served by
 * /api/files/public/[...key]; the private directory is never exposed by a route.
 */
export class LocalStorage implements StorageAdapter {
  readonly driver = "local" as const;
  private readonly root: string;

  constructor(
    root: string,
    private readonly publicBaseUrl = "/api/files/public",
  ) {
    this.root = path.resolve(root);
  }

  /** Absolute path for a key, guaranteed to stay inside its bucket directory. */
  private resolve(bucket: Bucket, key: string): string {
    assertSafeKey(key);
    const bucketDir = path.join(this.root, bucket);
    const full = path.resolve(bucketDir, key);
    if (!full.startsWith(bucketDir + path.sep)) throw new Error("Path escapes storage bucket");
    return full;
  }

  async put({ bucket, key, body, contentType }: PutInput): Promise<StoredObject> {
    const file = this.resolve(bucket, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, body, { flag: "wx" }); // never overwrite: keys are unique
    return { bucket, key, size: body.length, contentType };
  }

  async get(bucket: Bucket, key: string): Promise<FetchedObject | null> {
    const file = this.resolve(bucket, key);
    try {
      const [body, info] = await Promise.all([readFile(file), stat(file)]);
      return { body, size: info.size, contentType: contentTypeForKey(key) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async delete(bucket: Bucket, key: string): Promise<void> {
    await rm(this.resolve(bucket, key), { force: true });
  }

  publicUrl(key: string): string {
    assertSafeKey(key);
    return `${this.publicBaseUrl}/${key}`;
  }
}

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import {
  assertSafeKey,
  contentTypeForKey,
  type Bucket,
  type FetchedObject,
  type PutInput,
  type StorageAdapter,
  type StoredObject,
} from "./types";

export interface S3StorageOptions {
  endpoint?: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBucket: string;
  privateBucket: string;
  /** CDN / public domain of the public bucket, e.g. https://cdn.timorplaza.com */
  publicBaseUrl?: string;
}

/** Works with AWS S3, Cloudflare R2 and MinIO (set `endpoint` for the latter two). */
export class S3Storage implements StorageAdapter {
  readonly driver = "s3" as const;
  private readonly client: S3Client;

  constructor(private readonly options: S3StorageOptions) {
    this.client = new S3Client({
      region: options.region,
      endpoint: options.endpoint,
      forcePathStyle: Boolean(options.endpoint),
      credentials: {
        accessKeyId: options.accessKeyId,
        secretAccessKey: options.secretAccessKey,
      },
    });
  }

  private bucketName(bucket: Bucket): string {
    return bucket === "public" ? this.options.publicBucket : this.options.privateBucket;
  }

  async put({ bucket, key, body, contentType }: PutInput): Promise<StoredObject> {
    assertSafeKey(key);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName(bucket),
        Key: key,
        Body: body,
        ContentType: contentType,
        // Public assets get unique keys per upload, so they can be cached forever.
        CacheControl: bucket === "public" ? "public, max-age=31536000, immutable" : "private, no-store",
      }),
    );
    return { bucket, key, size: body.length, contentType };
  }

  async get(bucket: Bucket, key: string): Promise<FetchedObject | null> {
    assertSafeKey(key);
    try {
      const out = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucketName(bucket), Key: key }),
      );
      const bytes = await out.Body?.transformToByteArray();
      if (!bytes) return null;
      return {
        body: Buffer.from(bytes),
        size: bytes.length,
        contentType: out.ContentType ?? contentTypeForKey(key),
      };
    } catch (error) {
      const name = (error as { name?: string }).name;
      if (name === "NoSuchKey" || name === "NotFound") return null;
      throw error;
    }
  }

  async delete(bucket: Bucket, key: string): Promise<void> {
    assertSafeKey(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucketName(bucket), Key: key }));
  }

  publicUrl(key: string): string {
    assertSafeKey(key);
    const base = this.options.publicBaseUrl?.replace(/\/+$/, "");
    if (base) return `${base}/${key}`;
    // Fallback: path-style URL on the endpoint.
    const endpoint = (this.options.endpoint ?? `https://s3.${this.options.region}.amazonaws.com`).replace(/\/+$/, "");
    return `${endpoint}/${this.options.publicBucket}/${key}`;
  }
}

import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { auditMeta, type AuditMeta } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth-user";
import { slugify } from "@/lib/slug";

/** Who is doing what, from where — passed to every admin service call. */
export interface AdminCtx {
  actor: AuthUser;
  meta: AuditMeta;
}

export function adminCtx(actor: AuthUser, source: Request | Headers): AdminCtx {
  return { actor, meta: auditMeta(source) };
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function paging(input: { page: number; pageSize: number }) {
  return { skip: (input.page - 1) * input.pageSize, take: input.pageSize };
}

export function toPage<T>(items: T[], total: number, input: { page: number; pageSize: number }): Page<T> {
  return {
    items,
    page: input.page,
    pageSize: input.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / input.pageSize)),
  };
}

/** Drop `undefined` keys so a partial PATCH body only touches the fields that were sent. */
export function compact<T extends Record<string, unknown>>(obj: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}

/** Prisma needs `JsonNull` (not `null`) to store SQL NULL in a Json column. */
export function jsonOrNull(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
  if (value === undefined) return undefined;
  return value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue);
}

/** `base`, `base-2`, `base-3`… until `exists(slug)` is false. */
export async function uniqueSlug(
  source: string,
  exists: (slug: string) => Promise<boolean>,
  fallback = "item",
): Promise<string> {
  const base = slugify(source).slice(0, 100) || fallback;
  let candidate = base;
  for (let n = 2; await exists(candidate); n++) candidate = `${base}-${n}`;
  return candidate;
}

/** Case-insensitive "contains" filter on several columns. */
export function containsAny<K extends string>(q: string | undefined, fields: readonly K[]) {
  if (!q) return undefined;
  return { OR: fields.map((f) => ({ [f]: { contains: q, mode: "insensitive" as const } })) } as {
    OR: Record<K, { contains: string; mode: "insensitive" }>[];
  };
}

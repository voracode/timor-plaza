import "server-only";
import { randomInt } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import type { userCreateSchema, userListQuerySchema, userUpdateSchema } from "@/lib/validation/admin";
import { compact, containsAny, paging, toPage, type AdminCtx } from "./context";

/** Only these fields ever leave the server: never password hashes, sessions or 2FA secrets. */
const PUBLIC_USER = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  twoFactorEnabled: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

// ─── Passwords ───────────────────────────────────────────────────────────────

const LOWER = "abcdefghjkmnpqrstuvwxyz";
const UPPER = "ABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const SYMBOLS = "-_.!#";

/** 20-char random password (crypto RNG) with at least one of each class, no look-alike characters. */
export function generatePassword(length = 20): string {
  const all = LOWER + UPPER + DIGITS + SYMBOLS;
  const pick = (set: string) => set[randomInt(set.length)]!;
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SYMBOLS)];
  while (chars.length < length) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

// ─── Reads ───────────────────────────────────────────────────────────────────

export async function listUsers(query: z.infer<typeof userListQuerySchema>) {
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.active ? { isActive: query.active === "true" } : {}),
    ...containsAny(query.q, ["name", "email"] as const),
  };
  const db = getDb();
  const [items, total] = await Promise.all([
    db.user.findMany({ where, select: PUBLIC_USER, orderBy: [{ isActive: "desc" }, { name: "asc" }], ...paging(query) }),
    db.user.count({ where }),
  ]);
  return toPage(items, total, query);
}

export async function getUser(id: string) {
  const user = await getDb().user.findUnique({ where: { id }, select: PUBLIC_USER });
  if (!user) throw Errors.notFound("User");
  return user;
}

// ─── Safety rails ────────────────────────────────────────────────────────────

/** Refuse changes that would leave the system without an active SUPER_ADMIN. */
async function assertNotLastSuperAdmin(tx: Prisma.TransactionClient, id: string) {
  const others = await tx.user.count({ where: { role: "SUPER_ADMIN", isActive: true, id: { not: id } } });
  if (others === 0) throw Errors.conflict("This is the last active Super Admin; promote someone else first");
}

// ─── Writes ──────────────────────────────────────────────────────────────────

/** Create a staff account. Public sign-up is disabled, so this is the only way in. */
export async function createUser(ctx: AdminCtx, input: z.infer<typeof userCreateSchema>) {
  const db = getDb();
  if (await db.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
    throw Errors.conflict("A user with this e-mail already exists");
  }

  const temporaryPassword = input.password ? undefined : generatePassword();
  const password = input.password ?? temporaryPassword!;

  const ba = await getAuth().$context;
  const created = await ba.internalAdapter.createUser(
    {
      email: input.email,
      name: input.name,
      emailVerified: true,
      role: input.role,
      isActive: true,
    },
    { method: "admin" }, // provisioning source: created by a Super Admin, not self-registered
  );
  try {
    await ba.internalAdapter.linkAccount({
      userId: created.id,
      providerId: "credential",
      accountId: created.id,
      password: await ba.password.hash(password),
    });
  } catch (error) {
    await db.user.delete({ where: { id: created.id } }).catch(() => undefined);
    throw error;
  }

  await writeAudit(db, {
    actorId: ctx.actor.id,
    action: "CREATE",
    entityType: "User",
    entityId: created.id,
    after: { email: input.email, name: input.name, role: input.role },
    meta: ctx.meta,
  });

  return { user: await getUser(created.id), temporaryPassword };
}

export async function updateUser(ctx: AdminCtx, id: string, input: z.infer<typeof userUpdateSchema>) {
  const data = compact(input);
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");

  const selfChange = ctx.actor.id === id && (input.role !== undefined || input.isActive !== undefined);
  if (selfChange) throw Errors.forbidden("You cannot change your own role or suspend your own account");

  return getDb().$transaction(async (tx) => {
    const before = await tx.user.findUnique({ where: { id }, select: PUBLIC_USER });
    if (!before) throw Errors.notFound("User");

    const losesSuperAdmin =
      before.role === "SUPER_ADMIN" && before.isActive && (input.role !== undefined && input.role !== "SUPER_ADMIN" || input.isActive === false);
    if (losesSuperAdmin) await assertNotLastSuperAdmin(tx, id);

    const after = await tx.user.update({ where: { id }, data, select: PUBLIC_USER });

    // Suspension and role changes take effect immediately: sign the person out everywhere.
    if (input.isActive === false || (input.role !== undefined && input.role !== before.role)) {
      await tx.session.deleteMany({ where: { userId: id } });
    }

    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: input.role !== undefined || input.isActive !== undefined ? "STATUS_CHANGE" : "UPDATE",
      entityType: "User",
      entityId: id,
      before,
      after,
      meta: ctx.meta,
    });
    return after;
  });
}

/** Set a fresh temporary password and sign the user out everywhere. Returned once, never stored in clear. */
export async function resetPassword(ctx: AdminCtx, id: string) {
  const db = getDb();
  const user = await db.user.findUnique({ where: { id }, select: { id: true, email: true } });
  if (!user) throw Errors.notFound("User");

  const temporaryPassword = generatePassword();
  const ba = await getAuth().$context;
  const hash = await ba.password.hash(temporaryPassword);

  const hasCredential = await db.account.findFirst({ where: { userId: id, providerId: "credential" }, select: { id: true } });
  if (hasCredential) await ba.internalAdapter.updatePassword(id, hash);
  else await ba.internalAdapter.linkAccount({ userId: id, providerId: "credential", accountId: id, password: hash });

  await db.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { userId: id } });
    await writeAudit(tx, { actorId: ctx.actor.id, action: "UPDATE", entityType: "User", entityId: id, after: { passwordReset: true }, meta: ctx.meta });
  });
  return { temporaryPassword };
}

/** Lost authenticator: remove 2FA so the user can sign in and enrol again. */
export async function disableTwoFactor(ctx: AdminCtx, id: string) {
  return getDb().$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id }, select: { id: true, twoFactorEnabled: true } });
    if (!user) throw Errors.notFound("User");
    await tx.twoFactor.deleteMany({ where: { userId: id } });
    await tx.user.update({ where: { id }, data: { twoFactorEnabled: false } });
    await tx.session.deleteMany({ where: { userId: id } });
    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: "UPDATE",
      entityType: "User",
      entityId: id,
      before: { twoFactorEnabled: user.twoFactorEnabled },
      after: { twoFactorEnabled: false },
      meta: ctx.meta,
    });
  });
}

export async function deleteUser(ctx: AdminCtx, id: string) {
  if (ctx.actor.id === id) throw Errors.forbidden("You cannot delete your own account");
  try {
    await getDb().$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id }, select: PUBLIC_USER });
      if (!before) throw Errors.notFound("User");
      if (before.role === "SUPER_ADMIN" && before.isActive) await assertNotLastSuperAdmin(tx, id);
      await tx.user.delete({ where: { id } });
      await writeAudit(tx, { actorId: ctx.actor.id, action: "DELETE", entityType: "User", entityId: id, before, meta: ctx.meta });
    });
  } catch (error) {
    // The immutable audit log references people who ever acted, so those accounts can only be suspended.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw Errors.conflict("This user has recorded activity and cannot be deleted; suspend the account instead");
    }
    throw error;
  }
}

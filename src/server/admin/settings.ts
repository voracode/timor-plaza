import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { SETTING_SCHEMAS, settingKeySchema, type SettingKey } from "@/lib/validation/admin";
import type { AdminCtx } from "./context";

export async function listSettings() {
  const rows = await getDb().siteSetting.findMany({ orderBy: { key: "asc" } });
  return rows.map((r) => ({ key: r.key, value: r.valueJson, updatedAt: r.updatedAt }));
}

export async function getSetting(key: string) {
  const parsed = settingKeySchema.safeParse(key);
  if (!parsed.success) throw Errors.notFound("Setting");
  const row = await getDb().siteSetting.findUnique({ where: { key: parsed.data } });
  return { key: parsed.data, value: row?.valueJson ?? null, updatedAt: row?.updatedAt ?? null };
}

/** Validate `value` against the schema for `key` and store it. Unknown keys are rejected. */
export async function updateSetting(ctx: AdminCtx, key: string, value: unknown) {
  const parsedKey = settingKeySchema.safeParse(key);
  if (!parsedKey.success) throw Errors.notFound("Setting");
  const settingKey: SettingKey = parsedKey.data;
  const clean = SETTING_SCHEMAS[settingKey].parse(value) as Prisma.InputJsonValue;

  return getDb().$transaction(async (tx) => {
    const before = await tx.siteSetting.findUnique({ where: { key: settingKey } });
    const after = await tx.siteSetting.upsert({
      where: { key: settingKey },
      create: { key: settingKey, valueJson: clean, updatedById: ctx.actor.id },
      update: { valueJson: clean, updatedById: ctx.actor.id },
    });
    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: before ? "UPDATE" : "CREATE",
      entityType: "SiteSetting",
      entityId: settingKey,
      before: before ? { value: before.valueJson } : undefined,
      after: { value: after.valueJson },
      meta: ctx.meta,
    });
    return { key: settingKey, value: after.valueJson, updatedAt: after.updatedAt };
  });
}

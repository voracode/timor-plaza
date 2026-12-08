import "server-only";
import { after } from "next/server";
import type { InquiryType, Prisma } from "@/generated/prisma/client";
import type { z } from "zod";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { notifyNewInquiry } from "@/lib/notify";
import { can } from "@/lib/rbac";
import type { inquiryListQuerySchema, inquiryUpdateSchema } from "@/lib/validation/admin";
import { compact, containsAny, paging, toPage, type AdminCtx } from "./context";

/**
 * Inquiry inbox + leasing CRM share one table but are separate modules:
 *   - inquiry:read        → contact / event booking / hotel group enquiries (Concierge)
 *   - leasingInquiry:read → leasing leads (Directory & Leasing Officer)
 * SUPER_ADMIN holds both. A role never sees, or can touch, the other module's rows.
 */
const GENERAL_TYPES: InquiryType[] = ["CONTACT", "EVENT_BOOKING", "HOTEL_GROUP"];

function visibleTypes(role: string): InquiryType[] {
  const types: InquiryType[] = [];
  if (can(role, "inquiry:read")) types.push(...GENERAL_TYPES);
  if (can(role, "leasingInquiry:read")) types.push("LEASING");
  return types;
}

const INCLUDE = {
  leasingSpace: { select: { id: true, code: true, monthlyRateUsd: true, status: true } },
  assignedTo: { select: { id: true, name: true, email: true } },
} satisfies Prisma.InquiryInclude;

export async function listInquiries(ctx: AdminCtx, query: z.infer<typeof inquiryListQuerySchema>) {
  const allowed = visibleTypes(ctx.actor.role);
  if (query.type && !allowed.includes(query.type)) throw Errors.forbidden();

  const where: Prisma.InquiryWhereInput = {
    type: { in: query.type ? [query.type] : allowed },
    ...(query.status ? { status: query.status } : {}),
    ...(query.leadStage ? { leadStage: query.leadStage } : {}),
    ...(query.assignedToId ? { assignedToId: query.assignedToId } : {}),
    ...containsAny(query.q, ["fullName", "email", "companyName", "message"] as const),
  };
  const db = getDb();
  const [items, total] = await Promise.all([
    db.inquiry.findMany({
      where,
      include: INCLUDE,
      orderBy: [{ isUrgent: "desc" }, { createdAt: "desc" }],
      ...paging(query),
      // The client IP is only ever needed for abuse handling, not for staff screens.
      omit: { ipAddress: true },
    }),
    db.inquiry.count({ where }),
  ]);
  return toPage(items, total, query);
}

export async function getInquiry(ctx: AdminCtx, id: string) {
  const inquiry = await getDb().inquiry.findFirst({
    where: { id, type: { in: visibleTypes(ctx.actor.role) } },
    include: INCLUDE,
    omit: { ipAddress: true },
  });
  if (!inquiry) throw Errors.notFound("Inquiry"); // also hides rows of the other module
  return inquiry;
}

export async function updateInquiry(ctx: AdminCtx, id: string, input: z.infer<typeof inquiryUpdateSchema>) {
  const data = compact(input);
  if (!Object.keys(data).length) throw Errors.badRequest("Nothing to update");

  const result = await getDb().$transaction(async (tx) => {
    const before = await tx.inquiry.findUnique({ where: { id } });
    if (!before || !visibleTypes(ctx.actor.role).includes(before.type)) throw Errors.notFound("Inquiry");

    const needed = before.type === "LEASING" ? "leasingInquiry:update" : "inquiry:update";
    if (!can(ctx.actor.role, needed)) throw Errors.forbidden();
    if (input.leadStage !== undefined && before.type !== "LEASING") {
      throw Errors.validation({ leadStage: ["The lead pipeline only applies to leasing enquiries"] });
    }

    if (input.assignedToId) {
      const assignee = await tx.user.findUnique({ where: { id: input.assignedToId }, select: { isActive: true } });
      if (!assignee?.isActive) throw Errors.validation({ assignedToId: ["Pick an active staff member"] });
    }

    // Closing a lead resolves the enquiry unless the editor said otherwise.
    const update: Prisma.InquiryUncheckedUpdateInput = { ...data };
    if ((input.leadStage === "CLOSED_WON" || input.leadStage === "CLOSED_LOST") && input.status === undefined) {
      update.status = "RESOLVED";
    }

    const after = await tx.inquiry.update({ where: { id }, data: update, include: INCLUDE });
    const stageOrStatus = after.status !== before.status || after.leadStage !== before.leadStage;
    await writeAudit(tx, {
      actorId: ctx.actor.id,
      action: stageOrStatus ? "STATUS_CHANGE" : "UPDATE",
      entityType: "Inquiry",
      entityId: id,
      before,
      after,
      meta: ctx.meta,
    });
    return { before, after };
  });

  // Newly flagged urgent → page the team (Telegram) right away.
  if (result.after.isUrgent && !result.before.isUrgent) {
    const a = result.after;
    after(() =>
      notifyNewInquiry({
        id: a.id,
        type: a.type,
        department: a.department,
        fullName: a.fullName,
        email: a.email,
        phone: a.phone,
        companyName: a.companyName,
        message: a.message,
        budgetUsd: a.budgetUsd,
        spaceCode: a.leasingSpace?.code ?? null,
        isUrgent: true,
        createdAt: a.createdAt,
      }),
    );
  }

  const { ipAddress: _omit, ...safe } = result.after as typeof result.after & { ipAddress?: unknown };
  return safe;
}

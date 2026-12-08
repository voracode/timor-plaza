import "server-only";
import { after } from "next/server";
import { Prisma, type InquiryDepartment } from "@/generated/prisma/client";
import { getDb } from "@/lib/db";
import { Errors } from "@/lib/http/errors";
import { notifyNewInquiry } from "@/lib/notify";
import type { AnyInquiryInput } from "@/lib/validation/public";

export interface RequestMeta {
  ip: string;
  userAgent?: string | null;
}

const DEPARTMENT_BY_TYPE: Record<Exclude<AnyInquiryInput["type"], "CONTACT">, InquiryDepartment> = {
  LEASING: "LEASING",
  EVENT_BOOKING: "MARKETING_EVENTS",
  HOTEL_GROUP: "HOTEL",
};

/**
 * Store a public enquiry (contact, leasing, booking, hotel group) and alert staff.
 * Bots that fill the honeypot field get a normal-looking success and nothing is stored.
 */
export async function createInquiry(
  input: AnyInquiryInput,
  meta: RequestMeta,
): Promise<{ stored: boolean }> {
  if (input.hp) return { stored: false };

  const db = getDb();

  let spaceCode: string | null = null;
  let leasingSpaceId: string | null = null;
  if (input.type === "LEASING" && input.leasingSpaceId) {
    const space = await db.leasingSpace.findUnique({
      where: { id: input.leasingSpaceId },
      select: { id: true, code: true },
    });
    if (!space) throw Errors.validation({ leasingSpaceId: ["This space does not exist"] });
    leasingSpaceId = space.id;
    spaceCode = space.code;
  }

  const department: InquiryDepartment =
    input.type === "CONTACT" ? input.department : DEPARTMENT_BY_TYPE[input.type];
  const budgetUsd =
    "budgetUsd" in input && input.budgetUsd !== undefined ? new Prisma.Decimal(input.budgetUsd) : null;

  const row = await db.inquiry.create({
    data: {
      type: input.type,
      department,
      fullName: input.fullName,
      companyName: input.companyName ?? null,
      email: input.email,
      phone: input.phone ?? null,
      leasingSpaceId,
      budgetUsd,
      message: input.message,
      locale: input.locale,
      leadStage: input.type === "LEASING" ? "NEW" : null,
      ipAddress: meta.ip === "unknown" ? null : meta.ip,
    },
  });

  after(() =>
    notifyNewInquiry({
      id: row.id,
      type: input.type,
      department,
      fullName: row.fullName,
      email: row.email,
      phone: row.phone,
      companyName: row.companyName,
      message: row.message,
      budgetUsd: row.budgetUsd,
      spaceCode,
      isUrgent: row.isUrgent,
      createdAt: row.createdAt,
    }),
  );

  return { stored: true };
}

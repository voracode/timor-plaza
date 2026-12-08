import type { MoneyInput } from "@/lib/format";

/** Plain-data shapes for the inquiry inbox and the leasing CRM. */

export const INQUIRY_TYPES = ["CONTACT", "LEASING", "EVENT_BOOKING", "HOTEL_GROUP"] as const;
export type InquiryType = (typeof INQUIRY_TYPES)[number];
export const GENERAL_TYPES = ["CONTACT", "EVENT_BOOKING", "HOTEL_GROUP"] as const satisfies readonly InquiryType[];

export const INQUIRY_STATUSES = ["NEW", "IN_PROGRESS", "RESOLVED", "SPAM"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

/** Pipeline order, left to right on the board. */
export const LEAD_STAGES = ["NEW", "CONTACTED", "SITE_VISIT", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST"] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const DEPARTMENTS = ["GENERAL", "LEASING", "MARKETING_EVENTS", "HOTEL", "CENTRE_MANAGEMENT", "HR"] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const TYPE_LABELS: Record<InquiryType, string> = {
  CONTACT: "Contact",
  LEASING: "Leasing",
  EVENT_BOOKING: "Event booking",
  HOTEL_GROUP: "Hotel group",
};

export const STATUS_LABELS: Record<InquiryStatus, string> = {
  NEW: "New",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  SPAM: "Spam",
};

export const STAGE_LABELS: Record<LeadStage, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  SITE_VISIT: "Site visit",
  NEGOTIATION: "Negotiation",
  CLOSED_WON: "Closed won",
  CLOSED_LOST: "Closed lost",
};

export const DEPARTMENT_LABELS: Record<Department, string> = {
  GENERAL: "General",
  LEASING: "Leasing",
  MARKETING_EVENTS: "Marketing & events",
  HOTEL: "Hotel",
  CENTRE_MANAGEMENT: "Centre management",
  HR: "HR",
};

export const isClosedStage = (stage: LeadStage | null): boolean => stage === "CLOSED_WON" || stage === "CLOSED_LOST";

export interface Assignee {
  id: string;
  name: string;
  /** May this person be given general-inbox enquiries / leasing leads? */
  general: boolean;
  leasing: boolean;
}

export interface InquiryDto {
  id: string;
  type: InquiryType;
  department: Department;
  fullName: string;
  companyName: string | null;
  email: string;
  phone: string | null;
  message: string;
  locale: string;
  status: InquiryStatus;
  leadStage: LeadStage | null;
  isUrgent: boolean;
  assignedToId: string | null;
  assignee: { id: string; name: string } | null;
  internalNotes: string | null;
  budgetUsd: number | null;
  space: { id: string; code: string; monthlyRateUsd: number } | null;
  /** ISO instants. */
  createdAt: string;
  updatedAt: string;
}

/** Structural view of an inquiry row as returned by the inbox service. */
export interface InquiryRowLike {
  id: string;
  type: InquiryType;
  department: Department;
  fullName: string;
  companyName: string | null;
  email: string;
  phone: string | null;
  message: string;
  locale: string;
  status: InquiryStatus;
  leadStage: LeadStage | null;
  isUrgent: boolean;
  assignedToId: string | null;
  assignedTo: { id: string; name: string } | null;
  internalNotes: string | null;
  budgetUsd: MoneyInput | null;
  leasingSpace: { id: string; code: string; monthlyRateUsd: MoneyInput } | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toInquiryDto(row: InquiryRowLike): InquiryDto {
  return {
    id: row.id,
    type: row.type,
    department: row.department,
    fullName: row.fullName,
    companyName: row.companyName,
    email: row.email,
    phone: row.phone,
    message: row.message,
    locale: row.locale,
    status: row.status,
    leadStage: row.leadStage,
    isUrgent: row.isUrgent,
    assignedToId: row.assignedToId,
    assignee: row.assignedTo ? { id: row.assignedTo.id, name: row.assignedTo.name } : null,
    internalNotes: row.internalNotes,
    budgetUsd: row.budgetUsd === null ? null : Number(row.budgetUsd.toString()),
    space: row.leasingSpace ? { id: row.leasingSpace.id, code: row.leasingSpace.code, monthlyRateUsd: Number(row.leasingSpace.monthlyRateUsd.toString()) } : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Body accepted by PATCH /api/admin/inquiries/[id] (see inquiryUpdateSchema). */
export interface InquiryPatch {
  status?: InquiryStatus;
  leadStage?: LeadStage;
  assignedToId?: string | null;
  internalNotes?: string;
  isUrgent?: boolean;
}

/** The fields of the PATCH response the UI merges back into its copy. */
export interface InquiryPatchResult {
  status: InquiryStatus;
  leadStage: LeadStage | null;
  isUrgent: boolean;
  assignedToId: string | null;
  assignedTo: { id: string; name: string } | null;
  internalNotes: string | null;
  updatedAt: string;
}

export function applyPatchResult(inquiry: InquiryDto, result: InquiryPatchResult): InquiryDto {
  return {
    ...inquiry,
    status: result.status,
    leadStage: result.leadStage,
    isUrgent: result.isUrgent,
    assignedToId: result.assignedToId,
    assignee: result.assignedTo ? { id: result.assignedTo.id, name: result.assignedTo.name } : null,
    internalNotes: result.internalNotes,
    updatedAt: result.updatedAt,
  };
}

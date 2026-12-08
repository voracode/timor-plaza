import { contactInquirySchema } from "@/lib/validation/public";
import { inquiryRoute } from "@/server/api/inquiry-route";

/** Contact Us form (multi-department). `type` is implied. */
export const POST = inquiryRoute(contactInquirySchema, "contact");

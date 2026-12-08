import { leasingInquirySchema } from "@/lib/validation/public";
import { inquiryRoute } from "@/server/api/inquiry-route";

/** Commercial leasing enquiry. `type` is implied; company and phone are required. */
export const POST = inquiryRoute(leasingInquirySchema, "leasing");

import { anyInquirySchema } from "@/lib/validation/public";
import { inquiryRoute } from "@/server/api/inquiry-route";

/** Generic endpoint: body must carry `type` = CONTACT | LEASING | EVENT_BOOKING | HOTEL_GROUP. */
export const POST = inquiryRoute(anyInquirySchema, "inquiry");

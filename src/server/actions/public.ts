"use server";

import { contactInquirySchema, leasingInquirySchema, newsletterSchema } from "@/lib/validation/public";
import { createInquiry } from "@/server/services/inquiries";
import { subscribe } from "@/server/services/newsletter";
import { formToObject, limitAction, runAction, type ActionState } from "./helpers";

/**
 * Server Actions for the public forms (progressive enhancement: they work
 * without client-side JS). Résumé uploads are NOT server actions on purpose —
 * they use POST /api/careers/apply so large multipart bodies are never buffered
 * by the proxy layer.
 *
 * Usage with React 19:  const [state, action] = useActionState(submitContact, { ok: true })
 */

export async function submitContact(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const meta = await limitAction("contact");
    const input = contactInquirySchema.parse(formToObject(form));
    await createInquiry(input, meta);
  });
}

export async function submitLeasingInquiry(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const meta = await limitAction("leasing");
    const input = leasingInquirySchema.parse(formToObject(form));
    await createInquiry(input, meta);
  });
}

export async function subscribeNewsletter(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    await limitAction("newsletter");
    const input = newsletterSchema.parse(formToObject(form));
    await subscribe(input);
  });
}

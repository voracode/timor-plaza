"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { adminFetch, errorMessage } from "@/components/admin/api";
import { useToast } from "@/components/admin/providers";
import type { InquiryPatch, InquiryPatchResult } from "./types";

/**
 * PATCH /api/admin/inquiries/[id] with a toast on failure and a server refresh on success.
 * Resolves to the saved fields, or `null` when the call failed (already reported to the user).
 */
export function useInquiryUpdate() {
  const router = useRouter();
  const toast = useToast();

  return useCallback(
    async (id: string, patch: InquiryPatch, successMessage?: string): Promise<InquiryPatchResult | null> => {
      try {
        const result = await adminFetch<InquiryPatchResult>(`/api/admin/inquiries/${id}`, { method: "PATCH", body: patch });
        if (successMessage) toast.success(successMessage);
        router.refresh();
        return result;
      } catch (error) {
        toast.error(errorMessage(error));
        return null;
      }
    },
    [router, toast],
  );
}

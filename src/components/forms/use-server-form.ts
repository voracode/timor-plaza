"use client";

import { useActionState } from "react";
import type { ActionState } from "@/server/actions/helpers";

export type FormState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; error: string; fields?: Record<string, string[]>; retryAfterSec?: number };

type ServerAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

/**
 * Adapts a Server Action to React 19's `useActionState` with a three-state
 * result ("idle" before the first submit, then success or error), so forms can
 * show a success message without mistaking the initial state for success.
 * Returns [state, formAction, pending] — pass `formAction` to <form action>.
 */
export function useServerForm(action: ServerAction) {
  return useActionState<FormState, FormData>(async (_previous, form) => {
    const result = await action({ ok: true }, form);
    return result.ok
      ? { status: "success" }
      : { status: "error", error: result.error, fields: result.fields, retryAfterSec: result.retryAfterSec };
  }, { status: "idle" });
}

/** First error message for a field, or null. Server messages are English, so callers usually only test for presence. */
export function fieldError(state: FormState, name: string): string | null {
  return state.status === "error" ? (state.fields?.[name]?.[0] ?? null) : null;
}

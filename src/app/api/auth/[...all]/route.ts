import type { NextRequest } from "next/server";
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

// Better Auth endpoints: /api/auth/sign-in/email, /sign-out, /get-session,
// /change-password, /two-factor/* … (public sign-up is disabled in lib/auth.ts).
// Built per request from the lazily-created auth instance.
export function GET(req: NextRequest) {
  return toNextJsHandler(getAuth()).GET(req);
}

export function POST(req: NextRequest) {
  return toNextJsHandler(getAuth()).POST(req);
}

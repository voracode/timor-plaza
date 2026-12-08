import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { ApiError, Errors } from "./errors";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/** JSON response that is never cached (all our API data is dynamic or private). */
export function json<T>(data: T, init: ResponseInit = {}): NextResponse {
  const headers = new Headers(init.headers);
  for (const [k, v] of Object.entries(NO_STORE)) if (!headers.has(k)) headers.set(k, v);
  return NextResponse.json(data, { ...init, headers });
}

export function errorResponse(error: ApiError): NextResponse {
  const headers = new Headers(NO_STORE);
  if (error.details.retryAfterSec) headers.set("Retry-After", String(error.details.retryAfterSec));
  return NextResponse.json(
    {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details.fields ? { fields: error.details.fields } : {}),
      },
    },
    { status: error.status, headers },
  );
}

/** Convert anything thrown into a safe JSON response (never leaks internals). */
export function handleError(error: unknown): NextResponse {
  if (error instanceof ApiError) return errorResponse(error);

  if (error instanceof z.ZodError) {
    return errorResponse(Errors.validation(z.flattenError(error).fieldErrors as Record<string, string[]>));
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002": {
        const target = (error.meta?.target as string[] | string | undefined) ?? [];
        const fields = Array.isArray(target) ? target : [String(target)];
        return errorResponse(Errors.conflict(`Already exists${fields.length ? ` (${fields.join(", ")})` : ""}`));
      }
      case "P2003":
      case "P2014":
        return errorResponse(Errors.conflict("This record is still referenced by other records"));
      case "P2025":
        return errorResponse(Errors.notFound("Record"));
    }
  }

  const id = randomUUID();
  console.error(`[api] unhandled error ${id}:`, error);
  return NextResponse.json(
    { error: { code: "INTERNAL", message: "Something went wrong", requestId: id } },
    { status: 500, headers: NO_STORE },
  );
}

type Handler<Ctx> = (req: NextRequest, ctx: Ctx) => Promise<Response | object | null | undefined>;

/**
 * Wrap a route handler: catches errors, validates nothing by itself, and lets
 * the handler simply `return { ok: true }` (turned into JSON) or a Response.
 */
export function route<Ctx = unknown>(handler: Handler<Ctx>) {
  return async (req: NextRequest, ctx: Ctx): Promise<Response> => {
    try {
      const result = await handler(req, ctx);
      if (result instanceof Response) return result;
      return json(result ?? { ok: true });
    } catch (error) {
      return handleError(error);
    }
  };
}

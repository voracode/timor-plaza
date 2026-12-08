import type { NextRequest } from "next/server";
import { escapeHtml } from "@/lib/sanitize";
import { unsubscribeWithToken } from "@/server/services/newsletter";

const TEXT = {
  ok: "You have been unsubscribed from the Timor Plaza newsletter.",
  bad: "This unsubscribe link is invalid.",
} as const;

function page(message: string, status: number): Response {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Timor Plaza</title></head><body style="font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem;color:#0f172a"><h1 style="font-size:1.25rem">Timor Plaza</h1><p>${escapeHtml(message)}</p></body></html>`,
    {
      status,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    },
  );
}

/** Link from newsletter e-mails: /api/newsletter/unsubscribe?token=… */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const ok = token.length > 0 && token.length < 600 && (await unsubscribeWithToken(token));
  return ok ? page(TEXT.ok, 200) : page(TEXT.bad, 400);
}

/** RFC 8058 one-click unsubscribe (List-Unsubscribe-Post). */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const ok = token.length > 0 && token.length < 600 && (await unsubscribeWithToken(token));
  return Response.json({ ok }, { status: ok ? 200 : 400, headers: { "Cache-Control": "no-store" } });
}

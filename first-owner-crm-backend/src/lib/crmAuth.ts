import { NextRequest, NextResponse } from "next/server";

// Shared gate + CORS for the CRM API routes (SERVER ONLY).

export const ALLOWED_ORIGINS = [
  "https://crm.firstonwertech.com",
  "https://firstonwertech.com",
  "https://www.firstonwertech.com",
  "https://firstowner.com",
  "https://www.firstowner.com",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:3000",
  "http://localhost:4000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];

const DEFAULT_KEY = "first-owner-crm-secret-key-2026";

export function crmAuthed(req: NextRequest): boolean {
  const key = process.env.CRM_API_KEY || DEFAULT_KEY;
  const reqKey = req.headers.get("x-crm-key") || "";

  // If request key is present and doesn't match ours, check if it's default key
  if (reqKey && reqKey !== key && reqKey !== DEFAULT_KEY) return false;

  const origin = req.headers.get("origin") || "";
  const referer = req.headers.get("referer") || "";

  if (!origin && !referer) return true;

  if (origin) {
    if (
      origin.startsWith("http://localhost:") ||
      origin.startsWith("http://127.0.0.1:") ||
      origin.includes(".vercel.app") ||
      origin.includes("firstonwertech.com")
    )
      return true;
    return ALLOWED_ORIGINS.includes(origin);
  }

  if (referer) {
    if (
      referer.startsWith("http://localhost:") ||
      referer.startsWith("http://127.0.0.1:") ||
      referer.includes(".vercel.app") ||
      referer.includes("firstonwertech.com")
    )
      return true;
    return ALLOWED_ORIGINS.some((a) => referer.startsWith(a));
  }

  return true;
}

export function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-crm-key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function withCors(req: NextRequest, res: NextResponse): NextResponse {
  const h = corsHeaders(req);
  for (const [k, v] of Object.entries(h)) res.headers.set(k, v);
  return res;
}

export function crmOptions(req: NextRequest): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

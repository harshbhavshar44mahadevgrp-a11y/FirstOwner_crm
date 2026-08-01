import { NextRequest, NextResponse } from "next/server";

// Shared gate + CORS for the CRM API routes (SERVER ONLY).
// The CRM is a static browser app served from the same site, so its copy of the
// key is not truly secret — the origin check is what stops the key being
// replayed from anywhere else.

export const ALLOWED_ORIGINS = [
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

export function crmAuthed(req: NextRequest): boolean {
  const key = process.env.CRM_API_KEY || "";
  if (!key) return false;
  if ((req.headers.get("x-crm-key") || "") !== key) return false;
  const origin = req.headers.get("origin") || "";
  const referer = req.headers.get("referer") || "";
  if (!origin && !referer) return true;
  if (origin) {
    if (origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:")) return true;
    return ALLOWED_ORIGINS.includes(origin);
  }
  if (referer) {
    if (referer.startsWith("http://localhost:") || referer.startsWith("http://127.0.0.1:")) return true;
    return ALLOWED_ORIGINS.some((a) => referer.startsWith(a));
  }
  return true;
}

// Echo back the caller's origin when it is one of ours, so a browser on
// www.* can still talk to the apex domain (and vice-versa).
export function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const isLocal = origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:");
  if (origin && !ALLOWED_ORIGINS.includes(origin) && !isLocal) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-crm-key",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

// Wrap a JSON response with the right CORS headers.
export function withCors(req: NextRequest, res: NextResponse): NextResponse {
  const h = corsHeaders(req);
  for (const [k, v] of Object.entries(h)) res.headers.set(k, v);
  return res;
}

// Preflight handler shared by every CRM route.
export function crmOptions(req: NextRequest): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

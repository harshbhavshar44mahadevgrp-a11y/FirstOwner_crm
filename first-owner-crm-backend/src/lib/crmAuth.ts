import { NextRequest, NextResponse } from "next/server";
import { sessionFromRequest, type SessionRow } from "./sessions";

// Shared gate + CORS for the CRM API routes (SERVER ONLY).

/* ── Session-based auth ───────────────────────────────────────────────────────
 *
 * Login (password or passkey) creates a server-side session token. Every API
 * call carries that token; `crmSession(req)` tells us which user it is, without
 * trusting anything the browser says about its own role.
 *
 * Enforcement is ON by default: a CRM route without a valid session gets 401.
 * `CRM_REQUIRE_SESSION=false` is an emergency switch that opens the API again
 * (never use it in production).
 *
 * Public routes (login ops, /api/feedback, /api/service-inquiry, /b/<id>, the
 * attendance kiosk with its own token) do not go through this gate.           */
const REQUIRE_SESSION =
  String(process.env.CRM_REQUIRE_SESSION || "true").toLowerCase() !== "false";

export type Role = "super-admin" | "admin" | "employee";
export type Actor = { id: string; username: string; role: Role; name?: string };

const asRole = (r: unknown): Role => (r === "super-admin" || r === "admin" ? r : "employee");

/** The request's session (null when there is none). */
export async function crmSession(req: NextRequest): Promise<SessionRow | null> {
  try {
    return await sessionFromRequest(req);
  } catch {
    return null;
  }
}

/**
 * Who is calling. Null = not logged in (or session expired). When enforcement
 * is switched off, a request without a session is treated as a super admin so
 * the CRM keeps working exactly as before the gate existed.
 */
export async function actorFromRequest(req: NextRequest): Promise<Actor | null> {
  const s = await crmSession(req);
  if (s) return { id: String(s.userId), username: String(s.username || ""), role: asRole(s.role) };
  if (!REQUIRE_SESSION) return { id: "", username: "", role: "super-admin" };
  return null;
}

export const isAdmin = (a: Actor | null) => !!a && (a.role === "admin" || a.role === "super-admin");
export const isSuper = (a: Actor | null) => !!a && a.role === "super-admin";

/** Legacy synchronous gate. Only meaningful when enforcement is off. */
export function crmAuthed(_req: NextRequest): boolean {
  return !REQUIRE_SESSION;
}

/** Async gate: ok=false when a session is required and missing. */
export async function crmGate(req: NextRequest): Promise<{ ok: boolean; session: SessionRow | null; actor: Actor | null }> {
  const session = await crmSession(req);
  const actor = await actorFromRequest(req);
  return { ok: !!actor, session, actor };
}

/** Is enforcement on — for the health / debug screen. */
export const sessionEnforced = () => REQUIRE_SESSION;

/* ── CORS ─────────────────────────────────────────────────────────────────────
 * Only the CRM's own origin (and the dev server) may call the API from a
 * browser. Any other site gets no CORS headers, so its requests are blocked.  */
function allowedOrigins(req: NextRequest): Set<string> {
  const set = new Set<string>();
  for (const v of [process.env.CRM_ORIGIN, process.env.PUBLIC_BASE_URL]) {
    try { if (v) set.add(new URL(v).origin); } catch { /* ignore bad env */ }
  }
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  if (host) set.add(`${proto}://${host}`);
  if (process.env.NODE_ENV !== "production") {
    set.add("http://localhost:5173"); set.add("http://127.0.0.1:5173"); set.add("http://localhost:4000");
  }
  return set;
}

export function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  if (!origin || !allowedOrigins(req).has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-crm-session, x-crm-key, x-crm-user, x-portal-token",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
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

import { NextRequest, NextResponse } from "next/server";
import { sessionFromRequest, type SessionRow } from "./sessions";

// Shared gate + CORS for the CRM API routes (SERVER ONLY).

/* ── Session-based auth ───────────────────────────────────────────────────────
 *
 * Login (password ya passkey) ab server par ek session token banata hai. Har API
 * call us token ke saath aati hai, aur `crmSession(req)` batata hai ki request
 * kis user ki hai — browser ke bheje hue role par bharosa kiye bina.
 *
 * ⚠️ MIGRATION — abhi enforcement DEFAULT OFF hai.
 *
 * Iski wajah: CRM ke dozens purane API call abhi tak session token bhejte nahi
 * the. Aaj hi hard enforcement chalu kar dete to poora CRM ek saath band ho
 * jaata. Isliye:
 *
 *   CRM_REQUIRE_SESSION unset / "false"  → sab allow (aaj jaisa), par jahan
 *                                          session hai wahan wo padh li jaati hai
 *   CRM_REQUIRE_SESSION = "true"         → bina valid session ke koi API nahi
 *
 * Sab clients token bhejne lage — ye `/api/crm/auth` ke login history me dikh
 * jaata hai — uske baad .env me CRM_REQUIRE_SESSION=true kar dena. Tab API
 * sach me band ho jaayegi. Tab tak session ek layer hai, deewar nahi.
 *
 * Jab tak ye OFF hai, API bina authentication ke khuli hai — ye jaan-boojh kar
 * liya gaya migration step hai, bhoola hua nahi.                              */
const REQUIRE_SESSION =
  String(process.env.CRM_REQUIRE_SESSION || "").toLowerCase() === "true";

/** Request ki session (na ho to null). Route ise role check ke liye use kar sakta hai. */
export async function crmSession(req: NextRequest): Promise<SessionRow | null> {
  try {
    return await sessionFromRequest(req);
  } catch {
    return null;
  }
}

/**
 * Purana synchronous gate — har route `if (!authed(req))` isi ko call karta hai.
 * Enforcement OFF hai to hamesha true (aaj jaisa behaviour).
 */
export function crmAuthed(_req: NextRequest): boolean {
  return !REQUIRE_SESSION;
}

/**
 * Naya async gate — enforcement ON hone par valid session maangta hai.
 * Route ise aise use karta hai:
 *
 *   const gate = await crmGate(req);
 *   if (!gate.ok) return withCors(req, bad("unauthorized", 401));
 *   // gate.session?.role — server ka bataya hua role
 */
export async function crmGate(req: NextRequest): Promise<{ ok: boolean; session: SessionRow | null }> {
  const session = await crmSession(req);
  if (!REQUIRE_SESSION) return { ok: true, session };
  return { ok: !!session, session };
}

/** Enforcement chalu hai ya nahi — health/debug screen ke liye. */
export const sessionEnforced = () => REQUIRE_SESSION;

export function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Max-Age": "86400",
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

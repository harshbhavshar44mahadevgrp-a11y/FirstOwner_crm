/**
 * /api/crm/work: Sales Portal shift (see lib/workShift.ts for the rules).
 *
 * POST { op: "start" | "beat" | "end" | "wrap", active?, wrap?, id? }
 *   The person is taken from the login session; `userId` in the body is only
 *   accepted while CRM_REQUIRE_SESSION is off (same as every other CRM route).
 * GET  → runs the time-based sweep (auto 6 PM close, inactivity email, admin
 *   alerts). Called by the daily Vercel cron; safe to call any time.
 */
import { NextRequest, NextResponse } from "next/server";
import { readAllAsync } from "@/lib/db";
import { withCors, crmOptions, crmSession, sessionEnforced } from "@/lib/crmAuth";
import { startShift, heartbeat, endShift, saveWrap, reopenShift, pauseShift, resumeShift, sweepShifts, officeNow } from "@/lib/workShift";

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

export async function GET(req: NextRequest) {
  const ran = await sweepShifts(req.nextUrl.searchParams.get("force") === "1" || !!req.headers.get("x-vercel-cron")).catch((e) => {
    console.error("work: sweep fail", e);
    return false;
  });
  return withCors(req, NextResponse.json({ ok: true, ran, office: officeNow() }));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const session = await crmSession(req);
  if (!session && sessionEnforced()) return withCors(req, bad("Please log in again.", 401));
  const uid = String(session?.userId || body?.userId || "");
  const user = (await readAllAsync<any>("crm_users")).find((u) => String(u.id) === uid);
  if (!user) return withCors(req, bad("Unknown user.", 401));

  try {
    const op = String(body?.op || "");
    let row: any;
    if (op === "start") row = await startShift(user);
    else if (op === "beat") row = await heartbeat(user, !!body?.active);
    else if (op === "end") row = await endShift(user, body?.wrap);
    else if (op === "wrap") row = await saveWrap(user, String(body?.id || ""), body?.wrap);
    // Super admin only (checked inside): re-open a shift that was ended by mistake.
    else if (op === "reopen") row = await reopenShift(user, String(body?.id || ""));
    else if (op === "pause") row = await pauseShift(user);
    else if (op === "resume") row = await resumeShift(user);
    else return withCors(req, bad("op must be start, beat, end, wrap, reopen, pause or resume"));
    if (op === "beat") await sweepShifts().catch((e) => console.error("work: sweep fail", e));
    return withCors(req, NextResponse.json({ ok: true, row, office: officeNow() }));
  } catch (e: any) {
    return withCors(req, bad(e?.message || "Could not save the shift."));
  }
}

export const dynamic = "force-dynamic";

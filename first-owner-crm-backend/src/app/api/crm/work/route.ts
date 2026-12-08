/**
 * /api/crm/work: Sales Portal shift (see lib/workShift.ts for the rules).
 *
 * POST { op: "start" | "beat" | "end" | "wrap", active?, wrap?, id? }
 *   The person is always the login session — a userId in the body is ignored.
 * GET  → runs the time-based sweep (auto 6 PM close, inactivity email, admin
 *   alerts). Called by the daily Vercel cron; safe to call any time.
 */
import { NextRequest, NextResponse } from "next/server";
import { readAllAsync } from "@/lib/db";
import { withCors, crmOptions, actorFromRequest } from "@/lib/crmAuth";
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
  const actor = await actorFromRequest(req);
  if (!actor) return withCors(req, bad("Please log in again.", 401));
  // Enforcement off (emergency switch) → fall back to the body like before.
  const uid = actor.id || String(body?.userId || "");
  const user = (await readAllAsync<any>("crm_users")).find((u) => String(u.id) === uid);
  if (!user) return withCors(req, bad("Unknown user.", 401));
  if (String(user.status).toLowerCase() === "inactive" || user.exEmployee === true) return withCors(req, bad("This account is inactive.", 403));

  try {
    const op = String(body?.op || "");
    let row: any;
    if (op === "start") row = await startShift(user);
    else if (op === "beat") row = await heartbeat(user, !!body?.active);
    else if (op === "end") row = await endShift(user, body?.wrap);
    else if (op === "wrap") row = await saveWrap(user, String(body?.id || ""), body?.wrap);
    // Super admin only (checked inside): re-open a shift that was ended by mistake.
    else if (op === "reopen") row = await reopenShift({ ...user, role: actor.role }, String(body?.id || ""));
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

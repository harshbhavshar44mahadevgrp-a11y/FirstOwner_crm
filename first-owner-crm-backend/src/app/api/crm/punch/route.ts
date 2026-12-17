/**
 * /api/crm/punch — Attendance Portal ka Check-In / Check-Out.
 *
 * Portal ka EK hi login hai (office ki attendance machine jaisa) — CRM ke
 * user accounts se alag. .env me:
 *   CRM_PORTAL_USER (default "attendance")  ·  CRM_PORTAL_PASS (default "FirstOwner@2026")
 * Login ke baad 12 ghante ka signed token milta hai; har call usi se hoti hai.
 * Employee apna naam chun ke Check-In / Check-Out karta hai.
 * Kab → SERVER ka office time (laptop ka clock badal ke koi bach nahi sakta).
 *
 * Rule — each employee's own timing (staff card shiftStart / shiftEnd,
 * default 10:00 AM – 6:00 PM):
 *   after start + 10 min        → Half Day, half a day's salary cut
 *   check-out before their end  → cut per minute left early
 *
 * POST { op: "login", username, password }      → { token }
 * GET  ?userId=&month=YYYY-MM  (x-portal-token)  → employees + us bande ka hisaab
 * POST { op: "in" | "out", userId } (x-portal-token)
 */
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { readAllAsync, writeAllAsync, genId } from "@/lib/db";
import { withCors, crmOptions } from "@/lib/crmAuth";
import { withLock } from "@/lib/lock";
import {
  applyLateCut, baseSalaryOf, earlyCutFor,
  LATE_CUT_REASON, EARLY_CUT_REASON, shiftOf, shiftLabel, minToHm,
} from "@/lib/salaryCut";

const ATTENDANCE = "crm_attendance";
const USERS = "crm_users";
const TZ = process.env.CRM_TIMEZONE || "Asia/Kolkata";

const PORTAL_USER = process.env.CRM_PORTAL_USER || "attendance";
const PORTAL_PASS = process.env.CRM_PORTAL_PASS || "FirstOwner@2026";
const SECRET = process.env.CRM_PORTAL_SECRET || process.env.CRM_API_KEY || "first-owner-portal";
const sign = (exp: number) => crypto.createHmac("sha256", SECRET).update(`portal.${exp}`).digest("hex");
const makeToken = () => { const exp = Date.now() + 12 * 3600 * 1000; return `${exp}.${sign(exp)}`; };
function tokenOk(req: NextRequest) {
  const [exp, sig] = String(req.headers.get("x-portal-token") || "").split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const want = sign(Number(exp));
  return sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
}
const same = (a: string, b: string) => {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
const isOf = (u: any) => (r: any) => (r.userId ? String(r.userId) === String(u.id) : norm(r.emp) === norm(u.name));

// Sirf saaf "Inactive" wale bahar — khaali / "active" (chhote akshar) status wale bhi dikhen
const isActive = (u: any) => norm(u?.status) !== "inactive" && u?.exEmployee !== true;
const isStaff = (u: any) => norm(u?.role) !== "super-admin";

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

function officeNow() {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  const hh = g("hour") === "24" ? "00" : g("hour");
  return {
    hm: `${hh}:${g("minute")}`,
    minutes: Number(hh) * 60 + Number(g("minute")),
    date: `${g("year")}-${g("month")}-${g("day")}`,
  };
}

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

export async function GET(req: NextRequest) {
  if (!tokenOk(req)) return withCors(req, bad("Portal session expired — please log in again.", 401));
  const sp = req.nextUrl.searchParams;
  const month = sp.get("month") || officeNow().date.slice(0, 7);
  const users = (await readAllAsync<any>(USERS)).filter((u) => isActive(u) && isStaff(u) && String(u?.name || "").trim());
  const employees = users.map((u) => ({ id: String(u.id), name: u.name }))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const u = users.find((x) => String(x.id) === String(sp.get("userId") || ""));
  if (!u) return withCors(req, NextResponse.json({ ok: true, employees, today: officeNow().date }));
  const rows = (await readAllAsync<any>(ATTENDANCE)).filter((r) => isOf(u)(r) && String(r.date).startsWith(month));
  const cuts = (await readAllAsync<any>("crm_salary_cuts")).filter((c) => norm(c.emp) === norm(u.name)
    && String(c.date).startsWith(month) && [LATE_CUT_REASON, EARLY_CUT_REASON].includes(c.reason));
  const base = await baseSalaryOf(u.name, u.username);
  const sh = await shiftOf({ id: String(u.id), name: u.name, username: u.username });
  return withCors(req, NextResponse.json({
    ok: true, employees, today: officeNow().date,
    person: { id: String(u.id), name: u.name, base, shift: { start: minToHm(sh.start), end: minToHm(sh.end), lateAfter: minToHm(sh.lateAfter) } },
    rows: rows.map(({ inFace, outFace, ...r }: any) => r),
    cuts: cuts.map((c) => ({ date: c.date, amount: c.amount, reason: c.reason })),
  }));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const op = String(body?.op || "");

  if (op === "login") {
    if (!same(String(body?.username || "").trim().toLowerCase(), PORTAL_USER.toLowerCase()) || !same(String(body?.password || ""), PORTAL_PASS)) {
      return withCors(req, bad("Incorrect portal username or password.", 401));
    }
    return withCors(req, NextResponse.json({ ok: true, token: makeToken() }));
  }

  if (!tokenOk(req)) return withCors(req, bad("Portal session expired — please log in again.", 401));
  const users = await readAllAsync<any>(USERS);
  const user = users.find((u) => String(u.id) === String(body?.userId || ""));
  if (!user || !isActive(user)) return withCors(req, bad("Please select your name first.", 400));
  return withLock(`punch:${user.id}`, () => punch(req, op, user));
}

async function punch(req: NextRequest, op: string, user: any) {
  const office = officeNow();
  const nowIso = new Date().toISOString();
  const rows = await readAllAsync<any>(ATTENDANCE);
  const todayRow = rows.find((r) => isOf(user)(r) && r.date === office.date);
  const shift = await shiftOf({ id: String(user.id), name: user.name, username: user.username });

  if (op === "in") {
    if (todayRow) return withCors(req, bad(`Already checked in today at ${todayRow.inTime}.`));
    if (office.minutes >= shift.end) return withCors(req, bad(`Your working hours are over (${shiftLabel(shift.end)}). Check in tomorrow.`));
    const halfDay = office.minutes > shift.lateAfter;
    let cutAmt = 0;
    if (halfDay) {
      try {
        const r = await applyLateCut({ name: user.name, username: user.username, minutes: office.minutes, date: office.date, via: "portal" });
        cutAmt = r.applied ? r.amount : 0;
      } catch (e) { console.error("punch in: cut fail", e); }
    }
    const row = {
      id: genId("attendance_"),
      emp: user.name, userId: String(user.id), assignedToId: String(user.id),
      date: office.date, inTime: office.hm, outTime: "", hours: 0,
      status: halfDay ? "Half Day" : "Present",
      lateIn: halfDay, autoHalfDay: halfDay,
      salaryCut: cutAmt, cutReason: cutAmt ? LATE_CUT_REASON : "",
      earlyCut: 0, via: "portal",
      shiftStart: minToHm(shift.start), shiftEnd: minToHm(shift.end),
      markedAt: nowIso, createdAt: nowIso, updatedAt: nowIso,
    };
    await writeAllAsync(ATTENDANCE, [row, ...rows]);
    return withCors(req, NextResponse.json({ ok: true, action: "check-in", row }));
  }

  if (op === "out") {
    if (!todayRow) return withCors(req, bad("No check-in today — please Check-In first."));
    if (todayRow.outTime) return withCors(req, bad(`Already checked out at ${todayRow.outTime}.`));
    const [ih, im] = String(todayRow.inTime).split(":").map(Number);
    const hours = Math.max(0, Math.round((office.minutes - (ih * 60 + im)) / 6) / 10);
    let earlyCut = 0;
    try {
      const base = await baseSalaryOf(user.name, user.username);
      const amt = earlyCutFor(office.minutes, base, Number(todayRow.salaryCut) || 0, shift);
      if (amt > 0) {
        const r = await applyLateCut({
          name: user.name, username: user.username, minutes: office.minutes,
          date: office.date, amount: amt, reason: EARLY_CUT_REASON, via: "portal",
        });
        earlyCut = r.applied ? r.amount : 0;
      }
    } catch (e) { console.error("punch out: cut fail", e); }
    const updated = { ...todayRow, outTime: office.hm, hours, earlyCut, checkOutMarkedAt: nowIso, updatedAt: nowIso };
    await writeAllAsync(ATTENDANCE, rows.map((r) => (r.id === todayRow.id ? updated : r)));
    return withCors(req, NextResponse.json({ ok: true, action: "check-out", row: updated }));
  }

  return withCors(req, bad("op must be 'in' or 'out'"));
}

export const dynamic = "force-dynamic";

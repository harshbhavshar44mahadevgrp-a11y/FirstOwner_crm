// ─────────────────────────────────────────────────────────────────────────────
// workShift.ts: Sales Portal shift = attendance (SERVER ONLY).
//
// Every time here is the SERVER's office clock (CRM_TIMEZONE), never the laptop's.
//   Start shift  → attendance check-in. After 10:10 = Half Day + late salary cut
//                  (same rule and code as the attendance kiosk). A kiosk punch the
//                  same day is reused, never doubled.
//   End shift    → wrap-up (what I did / tomorrow / blockers + auto counts) and
//                  attendance check-out. Before 6:00 PM = early check-out cut.
//   6:00 PM      → still-open shifts close themselves at 18:00 with no cut, and the
//                  employee is asked by email to fill the wrap-up.
//   2.5 h with no CRM activity → one email to the employee + an alert to admins.
//   Admin alerts → not started by 10:15, CRM closed 30+ min, 5+ overdue follow-ups,
//                  and every wrap-up.
//
// "Activity" = the person used the CRM (any click/typing/saving in it). Leniently set
// at 2.5 h so work in WhatsApp / LinkedIn tabs between CRM updates is never punished.
//
// sweepShifts() does the time-based work. It runs from requests the CRM already
// makes (notifications poll every 45 s, portal heartbeats every 3 min) and once a
// day from a Vercel cron, so it needs no server of its own.
// ─────────────────────────────────────────────────────────────────────────────
import { readAllAsync, writeAllAsync, genId } from "./db";
import { applyLateCut, baseSalaryOf, earlyCutFor, OFFICE_END, LATE_CUT_REASON, EARLY_CUT_REASON, shiftOf, shiftFrom, shiftLabel } from "./salaryCut";
import { sendMail } from "./mail";
import { withLock } from "./lock";
import { notifyOnce, type NotifInput } from "./notify";
// Shift alerts open the BDE desk unless they say otherwise.
const notifyShift = (list: NotifInput[]) => notifyOnce(list.map((n) => ({ page: "bde-desk", ...n })));
import { approvedWfhOn, staffCardOf } from "./people";

const SESS = "crm_work_sessions";
const ATT = "crm_attendance";
const USERS = "crm_users";
const STAFF = "crm_staff";
const LEADS = "crm_bde_leads";
const TASKS = "crm_daily_tasks";
const UPDATES = "crm_daily_updates";
const CUTS = "crm_salary_cuts";
const TZ = process.env.CRM_TIMEZONE || "Asia/Kolkata";

// 2.5 h without CRM activity → email. SHIFT_INACTIVE_MIN shortens it for local testing only.
export const INACTIVE_MIN = Number(process.env.SHIFT_INACTIVE_MIN) || 150;
export const OFFLINE_ALERT_MIN = 30;          // CRM closed this long → admin alert
export const NOT_STARTED_AFTER = 10 * 60 + 15; // 10:15
export const OVERDUE_ALERT = 5;               // overdue follow-ups per person → admin alert
const SALES = ["bde", "sales executive", "telecaller"];
const DONE = ["Converted", "Not Interested"];
const CRM_URL = process.env.PUBLIC_BASE_URL || process.env.CRM_ORIGIN || "https://crm.firstonwertech.com";

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
const nowIso = () => new Date().toISOString();

/* ── office clock ─────────────────────────────────────────────────────────── */
function parts(at: Date) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return { y: g("year"), mo: g("month"), d: g("day"), h: Number(g("hour")) % 24, mi: Number(g("minute")), s: Number(g("second")) };
}
export function officeNow(at = new Date()) {
  const p = parts(at);
  return {
    date: `${p.y}-${p.mo}-${p.d}`,
    minutes: p.h * 60 + p.mi,
    hm: `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`,
  };
}
const officeDateOf = (iso: unknown) => {
  const t = Date.parse(String(iso || ""));
  return Number.isFinite(t) ? officeNow(new Date(t)).date : "";
};
/** ISO instant of HH:MM (as minutes) on an office date. */
export function officeInstant(date: string, minutes: number) {
  const [y, m, d] = date.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const p = parts(new Date(guess));
  const offset = Date.UTC(+p.y, +p.mo - 1, +p.d, p.h, p.mi, p.s) - guess;
  return new Date(guess - offset).toISOString();
}
const isSunday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() === 0;
const hmOf = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** "13:05" → "1:05 PM" */
const hm12 = (hm: string) => { const [h, m] = String(hm).split(":").map(Number); return `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

/* ── shared bits ──────────────────────────────────────────────────────────── */
const attOf = (u: any) => (r: any) => (r.userId ? String(r.userId) === String(u.id) : norm(r.emp) === norm(u.name));

/** Shift emails go where the super admin chose in User Management (company or
 *  personal), falling back to the other address, then the staff record. */
async function emailOf(u: any) {
  const ok = (v: unknown) => String(v || "").includes("@");
  const order = u?.alertEmailTo === "personal" ? [u?.personalEmail, u?.email] : [u?.email, u?.personalEmail];
  const hit = order.find(ok);
  if (hit) return String(hit).trim();
  const staff = await readAllAsync<any>(STAFF);
  const s = staff.find((r) => norm(r.name) === norm(u?.name) || (u?.username && norm(r.username) === norm(u.username)));
  return String(s?.email || "");
}

/** Attendance check-out for that day (skipped if already checked out). */
async function checkOut(u: any, date: string, outMin: number, early: boolean) {
  const rows = await readAllAsync<any>(ATT);
  const row = rows.find((r) => attOf(u)(r) && r.date === date && !r.outTime);
  if (!row) return;
  const [ih, im] = String(row.inTime || "").split(":").map(Number);
  const hours = Number.isFinite(ih) ? Math.max(0, Math.round((outMin - (ih * 60 + (im || 0))) / 6) / 10) : 0;
  let earlyCut = 0;
  if (early) {
    try {
      const amt = earlyCutFor(outMin, await baseSalaryOf(u.name, u.username), Number(row.salaryCut) || 0, await shiftOf({ id: u.id, name: u.name, username: u.username }));
      if (amt > 0) {
        const r = await applyLateCut({ name: u.name, username: u.username, minutes: outMin, date, amount: amt, reason: EARLY_CUT_REASON, via: "sales-portal" });
        earlyCut = r.applied ? r.amount : 0;
      }
    } catch (e) { console.error("work: early cut fail", e); }
  }
  const now = nowIso();
  const next = { ...row, outTime: hmOf(outMin), hours, earlyCut, checkOutMarkedAt: now, updatedAt: now, outVia: early ? "sales-portal" : "auto-18:00" };
  await writeAllAsync(ATT, rows.map((r) => (r.id === row.id ? next : r)));
}

/* ── wrap-up ──────────────────────────────────────────────────────────────── */
export async function dayCounts(u: any, date: string) {
  const [leads, tasks] = await Promise.all([readAllAsync<any>(LEADS), readAllAsync<any>(TASKS)]);
  const mine = leads.filter((r) => String(r.bdeId) === String(u.id));
  const myTasks = tasks.filter((r) => String(r.assignedToId) === String(u.id) && r.date === date);
  return {
    leadsAdded: mine.filter((r) => officeDateOf(r.createdAt) === date).length,
    leadsUpdated: mine.filter((r) => officeDateOf(r.lastUpdateAt) === date).length,
    meetings: mine.filter((r) => (/^\d{4}-\d{2}-\d{2}$/.test(String(r.meetingAt || "")) ? String(r.meetingAt) : officeDateOf(r.meetingAt)) === date).length,
    won: mine.filter((r) => r.status === "Converted" && officeDateOf(r.convertedAt || r.lastUpdateAt || r.updatedAt) === date).length,
    tasksTotal: myTasks.length,
    tasksDone: myTasks.filter((r) => ["Submitted", "Approved"].includes(r.status)).length,
  };
}

async function buildWrap(u: any, date: string, input: any) {
  const did = String(input?.did || "").trim();
  if (!did) throw new Error("Write what you did today before ending the shift.");
  return { did, plan: String(input?.plan || "").trim(), blockers: String(input?.blockers || "").trim(), at: nowIso(), ...(await dayCounts(u, date)) };
}

/** Wrap-up also counts as the evening Daily Update and tells the admins. */
async function afterWrap(u: any, s: any) {
  const w = s.wrap;
  const hours = s.endAt ? Math.round((Date.parse(s.endAt) - Date.parse(s.startAt)) / 360000) / 10 : 0;
  const counts = `Leads added ${w.leadsAdded}, updated ${w.leadsUpdated}, meetings ${w.meetings}, converted ${w.won}, tasks ${w.tasksDone}/${w.tasksTotal}.`;
  try {
    const ups = await readAllAsync<any>(UPDATES);
    const mineEve = (r: any) => (String(r.empId) === String(u.id) || norm(r.emp) === norm(u.name)) && r.date === s.date && r.slot === "evening";
    const has = ups.some(mineEve);
    const work = `${w.did}

${counts}${w.plan ? `
Tomorrow: ${w.plan}` : ""}`;
    if (has && s.reopenedAt) {
      // Shift was restarted by the super admin: the new wrap-up replaces the portal's earlier one.
      await writeAllAsync(UPDATES, ups.map((r) => (mineEve(r) && r.via === "sales-portal" ? { ...r, work, hours, blockers: w.blockers, updatedAt: nowIso() } : r)));
    }
    if (!has) {
      const now = nowIso();
      await writeAllAsync(UPDATES, [{
        id: genId("daily_updates_"), emp: u.name, empId: String(u.id), date: s.date, slot: "evening", due: "18:40",
        work: `${w.did}\n\n${counts}${w.plan ? `\nTomorrow: ${w.plan}` : ""}`, hours, blockers: w.blockers,
        submittedTime: officeNow().hm, submittedAt: now, status: "Submitted", review: "Pending", reviewNote: "",
        via: "sales-portal", createdAt: now, updatedAt: now,
      }, ...ups]);
    }
  } catch (e) { console.error("work: daily update fail", e); }
  await notifyShift([{
    kind: "shift-wrap", dateKey: `${s.date}:${u.id}${s.reopenCount ? `:${s.reopenCount}` : ""}`, forRole: "admin",
    title: `${u.name} sent the day's wrap-up`,
    desc: `${w.did.slice(0, 140)}${w.blockers ? ` · Blocker: ${w.blockers.slice(0, 80)}` : ""} · ${counts}`,
  }]);
}

/* ── employee actions ─────────────────────────────────────────────────────── */
export const startShift = (u: any) => withLock(`shift:${u.id}`, () => startShiftInner(u));
async function startShiftInner(u: any) {
  const office = officeNow();
  const sessions = await readAllAsync<any>(SESS);
  const existing = sessions.find((s) => String(s.userId) === String(u.id) && s.date === office.date);
  if (existing) return existing;

  // Who may start a day from the CRM (instead of the office kiosk):
  //   - sales roles (the Sales Portal is their tool, in the office or remote)
  //   - staff whose work mode is Work from home / Hybrid
  //   - anyone with an approved Work From Home request for today
  const card = await staffCardOf({ id: u.id, name: u.name, username: u.username });
  const shift = shiftFrom(card);
  if (office.minutes >= shift.end) throw new Error(`Your working hours are over (${shiftLabel(shift.end)}). Start your shift tomorrow.`);
  const mode = norm(card?.workMode || "Office");
  const sales = SALES.includes(norm(card?.role));
  const wfhToday = mode === "office" ? await approvedWfhOn({ id: u.id, name: u.name, username: u.username }, office.date) : null;
  if (!sales && mode === "office" && !wfhToday) {
    throw new Error("Office days are marked at the office Attendance Portal. For a day at home, request Work From Home under My Work → Leave Applications.");
  }
  const remote = mode !== "office" || !!wfhToday;

  // Attendance: reuse a kiosk punch from today, otherwise check in now.
  const att = await readAllAsync<any>(ATT);
  let row = att.find((r) => attOf(u)(r) && r.date === office.date);
  if (!row) {
    const halfDay = office.minutes > shift.lateAfter;
    let cut = 0;
    if (halfDay) {
      try {
        const r = await applyLateCut({ name: u.name, username: u.username, minutes: office.minutes, date: office.date, via: "sales-portal" });
        cut = r.applied ? r.amount : 0;
      } catch (e) { console.error("work: late cut fail", e); }
    }
    const now = nowIso();
    row = {
      id: genId("attendance_"), emp: u.name, userId: String(u.id), assignedToId: String(u.id),
      date: office.date, inTime: office.hm, outTime: "", hours: 0,
      status: halfDay ? "Half Day" : "Present", lateIn: halfDay, autoHalfDay: halfDay,
      salaryCut: cut, cutReason: cut ? LATE_CUT_REASON : "", earlyCut: 0, via: "sales-portal",
      workMode: remote ? "WFH" : "Office",
      markedAt: now, createdAt: now, updatedAt: now,
    };
    await writeAllAsync(ATT, [row, ...(await readAllAsync<any>(ATT))]);
  }

  const now = nowIso();
  const s = {
    id: genId("work_sessions_"), sourceId: `work:${u.id}:${office.date}`,
    userId: String(u.id), name: u.name || u.username, date: office.date,
    startAt: now, lastSeenAt: now, lastActiveAt: now, remote,
    inTime: row.inTime, late: !!row.lateIn, attendanceId: row.id,
    createdAt: now, updatedAt: now,
  };
  await writeAllAsync(SESS, [s, ...(await readAllAsync<any>(SESS))]);
  // Two lambdas may have raced: keep the earliest session (and attendance row) for the day.
  try {
    const all = await readAllAsync<any>(SESS);
    const dup = all.filter((r) => String(r.userId) === String(u.id) && r.date === office.date).sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)));
    if (dup.length > 1) {
      const keep = dup[0].id;
      await writeAllAsync(SESS, all.filter((r) => !(dup.includes(r) && r.id !== keep)), all);
      if (keep !== s.id) return dup[0];
    }
  } catch (e) { console.error("work: dedupe fail", e); }
  return s;
}

async function patchSession(id: string, patch: any) {
  const rows = await readAllAsync<any>(SESS);
  const cur = rows.find((r) => r.id === id);
  if (!cur) return null;
  const next = { ...cur, ...patch, updatedAt: nowIso() };
  await writeAllAsync(SESS, rows.map((r) => (r.id === id ? next : r)));
  return next;
}

export async function heartbeat(u: any, active: boolean) {
  const office = officeNow();
  const rows = await readAllAsync<any>(SESS);
  const s = rows.find((r) => String(r.userId) === String(u.id) && r.date === office.date && !r.endAt);
  if (!s) return null;
  const now = nowIso();
  // A beat after a long gap means the tab was closed or reloaded — that is not
  // the person working, so it does not reset the inactivity clock.
  const gapMs = Date.now() - Date.parse(s.lastSeenAt || s.startAt || 0);
  const realActivity = active && gapMs < 8 * 60 * 1000;
  return patchSession(s.id, { lastSeenAt: now, ...(realActivity ? { lastActiveAt: now } : {}) });
}

export const endShift = (u: any, input: any) => withLock(`shift:${u.id}`, () => endShiftInner(u, input));
async function endShiftInner(u: any, input: any) {
  const office = officeNow();
  const rows = await readAllAsync<any>(SESS);
  let s = rows.find((r) => String(r.userId) === String(u.id) && r.date === office.date && !r.endAt);
  if (!s) throw new Error("No open shift today.");
  // Ending while paused closes the pause first, so the paused time is not counted as worked.
  if (openPause(s)) s = await closePause(u, s, new Date(Math.min(Date.now(), Date.parse(openPause(s).until))).toISOString(), "self");
  const wrap = await buildWrap(u, s.date, input);
  await checkOut(u, s.date, office.minutes, true);
  const now = nowIso();
  const next = await patchSession(s.id, { endAt: now, lastSeenAt: now, endedBy: "self", wrap });
  await afterWrap(u, next);
  return next;
}

/**
 * Super admin re-opens today's shift that was closed by mistake. The shift
 * continues as if it never ended: attendance check-out and the early check-out
 * cut are undone, and inactivity / offline alerts start fresh. If attendance was
 * never recorded (shift started on an old app version), it is created from the
 * original start time with the usual 10:10 rule.
 */
export async function reopenShift(actor: any, id: string) {
  if (norm(actor?.role) !== "super-admin") throw new Error("Only the super admin can restart a shift.");
  const office = officeNow();
  const rows = await readAllAsync<any>(SESS);
  const s = rows.find((r) => r.id === id);
  if (!s) throw new Error("Shift not found.");
  if (!s.endAt) return s;
  if (s.date !== office.date) throw new Error("Only today's shift can be restarted.");
  const u = (await readAllAsync<any>(USERS)).find((x) => String(x.id) === String(s.userId)) || { id: s.userId, name: s.name };
  const shift = await shiftOf({ id: String(u.id), name: u.name, username: u.username });
  if (office.minutes >= shift.end) throw new Error(`Working hours are over (${shiftLabel(shift.end)}).`);

  const att = await readAllAsync<any>(ATT);
  const row = att.find((r) => attOf(u)(r) && r.date === s.date);
  const now = nowIso();
  let attendanceId = row?.id;
  if (row && row.outTime) {
    await writeAllAsync(ATT, att.map((r) => (r.id === row.id
      ? { ...r, outTime: "", hours: 0, earlyCut: 0, checkOutMarkedAt: "", outVia: "", updatedAt: now } : r)));
    const cuts = await readAllAsync<any>(CUTS);
    const keep = cuts.filter((c) => !(norm(c.emp) === norm(u.name) && c.date === s.date && c.reason === EARLY_CUT_REASON));
    if (keep.length !== cuts.length) await writeAllAsync(CUTS, keep, cuts);
  } else if (!row) {
    const at = officeNow(new Date(s.startAt));
    const halfDay = at.minutes > shift.lateAfter;
    let cut = 0;
    if (halfDay) {
      try {
        const r = await applyLateCut({ name: u.name, username: u.username, minutes: at.minutes, date: s.date, via: "sales-portal" });
        cut = r.applied ? r.amount : 0;
      } catch (e) { console.error("work: late cut fail", e); }
    }
    attendanceId = genId("attendance_");
    await writeAllAsync(ATT, [{
      id: attendanceId, emp: u.name, userId: String(u.id), assignedToId: String(u.id),
      date: s.date, inTime: at.hm, outTime: "", hours: 0,
      status: halfDay ? "Half Day" : "Present", lateIn: halfDay, autoHalfDay: halfDay,
      salaryCut: cut, cutReason: cut ? LATE_CUT_REASON : "", earlyCut: 0, via: "sales-portal",
      markedAt: now, createdAt: now, updatedAt: now,
    }, ...att]);
  }

  const next = await patchSession(s.id, {
    endAt: "", endedBy: "", wrap: null, earlierWrap: s.wrap || s.earlierWrap || null,
    lastSeenAt: now, lastActiveAt: now, inactiveMailAt: "", offlineAlertAt: "",
    attendanceId, reopenedBy: actor.name || actor.username, reopenedAt: now, reopenCount: (Number(s.reopenCount) || 0) + 1,
  });
  await notifyShift([{
    kind: "shift-reopened", dateKey: `${s.date}:${s.userId}:${next.reopenCount}`, forUser: u.name,
    title: "Your shift was restarted", desc: `${actor.name || "The super admin"} restarted your shift. Keep working and end it again with a wrap-up.`,
  }]);
  return next;
}

/* ── pause (one per day, up to 1 hour) ─────────────────────────────────────
 * session.pauses = [{ from, until, to?, endedBy? }]. While a pause is open the
 * person shows as "Paused" and gets no inactive / offline alerts. It ends when
 * they press Resume, or by itself at `until`. The super admin is told both times. */
export const PAUSE_MIN = 60;
const openPause = (s: any) => { const p = (s.pauses || []).at(-1); return p && !p.to ? p : null; };
const lastPauseEnd = (s: any) => Math.max(0, ...(s.pauses || []).map((p: any) => Date.parse(p.to || "") || 0));
const hmAt = (iso: string) => officeNow(new Date(iso)).hm;
const pausedMinutes = (p: any) => Math.max(0, Math.round((Date.parse(p.to) - Date.parse(p.from)) / 60000));

export const pauseShift = (u: any) => withLock(`shift:${u.id}`, () => pauseShiftInner(u));
async function pauseShiftInner(u: any) {
  const office = officeNow();
  const rows = await readAllAsync<any>(SESS);
  const s = rows.find((r) => String(r.userId) === String(u.id) && r.date === office.date && !r.endAt);
  if (!s) throw new Error("Start your shift first.");
  if (openPause(s)) return s;
  if ((s.pauses || []).length) throw new Error("You have already used today's 1-hour pause.");
  const { end } = await shiftOf({ id: String(u.id), name: u.name, username: u.username });
  if (office.minutes >= end) throw new Error(`Working hours are over (${shiftLabel(end)}).`);
  const from = nowIso();
  const until = new Date(Math.min(Date.now() + PAUSE_MIN * 60000, Date.parse(officeInstant(office.date, end)))).toISOString();
  const next = await patchSession(s.id, { pauses: [{ from, until }] });
  await notifyShift([{
    kind: "shift-pause", dateKey: `${s.date}:${u.id}`, forRole: "super-admin",
    title: `${u.name} paused their shift`, desc: `Paused at ${hm12(office.hm)} · back by ${hm12(hmAt(until))}.`,
  }]);
  return next;
}

async function closePause(u: any, s: any, to: string, by: "self" | "auto") {
  const p = openPause(s);
  if (!p) return s;
  const done = { ...p, to, endedBy: by };
  const mins = pausedMinutes(done);
  const next = await patchSession(s.id, {
    pauses: [...(s.pauses || []).slice(0, -1), done],
    pausedMin: (Number(s.pausedMin) || 0) + mins,
    lastActiveAt: new Date(Math.max(Date.parse(s.lastActiveAt || s.startAt) || 0, Date.parse(to))).toISOString(),
  });
  await notifyShift([{
    kind: "shift-resume", dateKey: `${s.date}:${u.id}`, forRole: "super-admin",
    title: by === "self" ? `${u.name} is back from their pause` : `${u.name}'s 1-hour pause ended`,
    desc: `Paused ${mins} min (${hm12(hmAt(p.from))} – ${hm12(hmAt(to))})${by === "auto" ? ". The shift resumed automatically." : "."}`,
  }]);
  return next;
}

export const resumeShift = (u: any) => withLock(`shift:${u.id}`, () => resumeShiftInner(u));
async function resumeShiftInner(u: any) {
  const office = officeNow();
  const rows = await readAllAsync<any>(SESS);
  const s = rows.find((r) => String(r.userId) === String(u.id) && r.date === office.date && !r.endAt);
  if (!s) throw new Error("No open shift today.");
  const p = openPause(s);
  if (!p) return s;
  // Pressed late: the pause still only counts up to its hour.
  const to = new Date(Math.min(Date.now(), Date.parse(p.until))).toISOString();
  return closePause(u, s, to, Date.now() > Date.parse(p.until) ? "auto" : "self");
}

/** Wrap-up for a shift that closed itself at 6:00 PM. */
export async function saveWrap(u: any, id: string, input: any) {
  const rows = await readAllAsync<any>(SESS);
  const s = rows.find((r) => r.id === id && String(r.userId) === String(u.id));
  if (!s) throw new Error("Shift not found.");
  if (s.wrap) return s;
  const next = await patchSession(s.id, { wrap: await buildWrap(u, s.date, input) });
  await afterWrap(u, next);
  return next;
}

/* ── the sweep ────────────────────────────────────────────────────────────── */
let lastSweep = 0;

export async function sweepShifts(force = false) {
  if (!force && Date.now() - lastSweep < 60_000) return false;
  lastSweep = Date.now();

  const office = officeNow();
  const now = Date.now();
  const [sessions, users, staff] = await Promise.all([readAllAsync<any>(SESS), readAllAsync<any>(USERS), readAllAsync<any>(STAFF)]);
  const userOf = (s: any) => users.find((u) => String(u.id) === String(s.userId)) || { id: s.userId, name: s.name };
  const patches = new Map<string, any>();
  const notes: NotifInput[] = [];
  const mails: [string, string, string][] = [];
  const workday = !isSunday(office.date);

  for (const s of sessions) {
    if (s.endAt) continue;
    const u = userOf(s);
    const past = s.date < office.date;
    // Each person's own end time (staff card), default 6:00 PM.
    const end = shiftFrom(staff.find((c) => String(c.id) === String(u.id) || (u.username && norm(c.username) === norm(u.username)) || norm(c.name) === norm(u.name))).end;
    const endLabel = shiftLabel(end);

    // 1) End time (or an old day left open) → close at the end time, no cut.
    if (past || office.minutes >= end) {
      const at18 = officeInstant(s.date, end);
      // Last time the CRM was open. Closed more than 30 min before 6 PM = left
      // early without ending the shift: checked out at that time, with the
      // usual early-checkout cut. Otherwise closed at 18:00 with no cut.
      const seenAt = Math.max(Date.parse(s.lastSeenAt || s.startAt) || 0, lastPauseEnd(s));
      const abandoned = Number.isFinite(seenAt) && seenAt < Date.parse(at18) - OFFLINE_ALERT_MIN * 60000;
      const endAt = abandoned ? new Date(seenAt).toISOString() : (Date.parse(s.startAt) < Date.parse(at18) ? at18 : (s.lastSeenAt || s.startAt));
      const outMin = abandoned ? officeNow(new Date(seenAt)).minutes : end;
      try { await checkOut(u, s.date, outMin, abandoned); } catch (e) { console.error("work: auto checkout fail", e); }
      const op = openPause(s);
      patches.set(s.id, { endAt, endedBy: abandoned ? "auto-abandoned" : "auto-18:00",
        ...(op ? { pauses: [...s.pauses.slice(0, -1), { ...op, to: new Date(Math.min(Date.parse(op.until), Date.parse(endAt))).toISOString(), endedBy: "auto" }] } : {}) });
      notes.push({ kind: "shift-autoend", action: true, dateKey: `${s.date}:${s.userId}`, forUser: u.name, title: abandoned ? `Your shift was closed at ${officeNow(new Date(seenAt)).hm}` : `Your shift closed at ${endLabel}`, desc: abandoned ? "The CRM was closed long before your end time, so you were checked out at the last time it was open. Please fill the wrap-up." : "Open the Sales Portal and fill today's wrap-up." });
      if (abandoned) notes.push({ kind: "shift-abandoned", dateKey: `${s.date}:${s.userId}`, forRole: "admin", title: `${u.name} left without ending the shift`, desc: `CRM last open at ${officeNow(new Date(seenAt)).hm}; checked out then with the early check-out cut.` });
      mails.push([await emailOf(u), `Your shift closed at ${endLabel}`,
        `Hi ${u.name},\n\nYour Sales Portal shift for ${s.date} was closed automatically at ${endLabel} and you were checked out.\n\nPlease open the Sales Portal and fill today's wrap-up (what you did, tomorrow's plan, blockers):\n${CRM_URL}\n\nFirst Owner CRM`]);
      continue;
    }
    // Paused: no alerts until the hour is up; then the pause closes itself.
    const p = openPause(s);
    if (p && now < Date.parse(p.until)) continue;
    if (p) { try { await closePause(u, s, p.until, "auto"); } catch (e) { console.error("work: auto resume fail", e); } continue; }
    if (!workday) continue;

    // 2) No CRM activity for 2.5 h → tell the employee (once a day) and the admins.
    const idleMin = (now - Math.max(Date.parse(s.lastActiveAt || s.startAt), lastPauseEnd(s))) / 60000;
    if (idleMin >= INACTIVE_MIN && !s.inactiveMailAt) {
      patches.set(s.id, { ...(patches.get(s.id) || {}), inactiveMailAt: nowIso() });
      mails.push([await emailOf(u), "No activity on your shift for 2.5 hours",
        `Hi ${u.name},\n\nYour shift is open, but there has been no activity in the CRM for about ${Math.floor(idleMin / 60)}h ${Math.round(idleMin % 60)}m.\n\nIf you are working, update your leads or tasks in the Sales Portal.\nIf today's work is done, open the Sales Portal and press End shift (it asks for a short wrap-up):\n${CRM_URL}\n\nFirst Owner CRM`]);
      notes.push({ kind: "shift-inactive", action: true, dateKey: `${s.date}:${s.userId}`, forUser: u.name, title: "No activity for 2.5 hours", desc: "If today's work is done, end your shift with a wrap-up." });
      notes.push({ kind: "shift-inactive-admin", dateKey: `${s.date}:${s.userId}`, forRole: "admin", title: `${u.name}: no CRM activity for 2.5 h`, desc: `Shift open since ${s.inTime || officeNow(new Date(s.startAt)).hm}. An email was sent to them.` });
    }

    // 3) CRM closed for 30+ min during office hours → admins (once a day per person).
    const offMin = (now - Math.max(Date.parse(s.lastSeenAt || s.startAt), lastPauseEnd(s))) / 60000;
    if (offMin >= OFFLINE_ALERT_MIN && !s.offlineAlertAt) {
      patches.set(s.id, { ...(patches.get(s.id) || {}), offlineAlertAt: nowIso() });
      notes.push({ kind: "shift-offline", dateKey: `${s.date}:${s.userId}`, forRole: "admin", title: `${u.name} is offline`, desc: `CRM closed for ${Math.round(offMin)} min during the shift.` });
    }
  }

  // 4) Daily admin alerts (workdays, office hours).
  if (workday && office.minutes >= NOT_STARTED_AFTER && office.minutes < OFFICE_END) {
    const att = await readAllAsync<any>(ATT);
    const startedIds = new Set(sessions.filter((s) => s.date === office.date).map((s) => String(s.userId)));
    const startedNames = new Set([
      ...sessions.filter((s) => s.date === office.date).map((s) => norm(s.name)),
      ...att.filter((r) => r.date === office.date).map((r) => norm(r.emp)),
    ]);
    const missing = [...new Set(staff
      .filter((s) => SALES.includes(norm(s.role)) && norm(s.status) !== "inactive")
      .filter((s) => {
        const u = users.find((x) => norm(x.name) === norm(s.name) || (s.username && norm(x.username) === norm(s.username)));
        return !(u && startedIds.has(String(u.id))) && !startedNames.has(norm(s.name));
      })
      .map((s) => String(s.name).trim()))];
    if (missing.length) notes.push({ kind: "shift-notstarted", dateKey: office.date, forRole: "admin", title: `${missing.length} not on shift at 10:15`, desc: missing.join(", ") });

    const leads = await readAllAsync<any>(LEADS);
    const over = new Map<string, number>();
    leads.filter((r) => r.nextFollowUp && r.nextFollowUp < office.date && !DONE.includes(r.status))
      .forEach((r) => over.set(r.bdeName || "Unknown", (over.get(r.bdeName || "Unknown") || 0) + 1));
    const heavy = [...over].filter(([, n]) => n >= OVERDUE_ALERT).sort((a, b) => b[1] - a[1]);
    if (heavy.length) notes.push({ kind: "shift-overdue", dateKey: office.date, forRole: "admin", title: "Overdue follow-ups piling up", desc: heavy.map(([n, c]) => `${n} ${c}`).join(", ") });
  }

  if (patches.size) {
    const fresh = await readAllAsync<any>(SESS);
    const t = nowIso();
    await writeAllAsync(SESS, fresh.map((r) => (patches.has(r.id) ? { ...r, ...patches.get(r.id), updatedAt: t } : r)));
  }
  await notifyShift(notes);
  await Promise.all(mails.map(([to, sub, text]) => sendMail(to, sub, text)));
  return true;
}

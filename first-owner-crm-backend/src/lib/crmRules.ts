// ─────────────────────────────────────────────────────────────────────────────
// crmRules.ts — business rules the SERVER applies on the generic CRUD route.
//
// These used to live in the browser (leave approval wrote the salary cut from
// the approver's tab; daily updates were stamped with the laptop clock…). Now
// the server owns them, so every client — and every API caller — gets the same
// result.
// ─────────────────────────────────────────────────────────────────────────────
import type { Actor } from "./crmAuth";
import type { CrmCollection } from "./crmStore";
import { readAllAsync, writeAllAsync, removeRowsAsync, genId } from "./db";
import { leaveDays, LEAVE_TYPES, WFH, isIsoDate, officeDate, rowBelongsTo, norm, renamePerson, findUser } from "./people";
import { baseSalaryOf } from "./salaryCut";
import { applyDailyTaskRules } from "./dailyTaskRules";

export class RuleError extends Error { status = 400; }
const fail = (msg: string): never => { throw new RuleError(msg); };
const isAdmin = (a: Actor) => a.role === "admin" || a.role === "super-admin";

const TZ = process.env.CRM_TIMEZONE || "Asia/Kolkata";
function officeNow(at = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(at);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  const hh = g("hour") === "24" ? "00" : g("hour");
  return { hm: `${hh}:${g("minute")}`, minutes: Number(hh) * 60 + Number(g("minute")), date: officeDate(at) };
}
const isoAdd = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const money = (v: unknown, what: string, allowZero = false) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0)) fail(`${what} must be a positive number.`);
  return Math.round(n);
};

/* Daily update slots (same as the frontend's employeeRules.js). */
const SLOT_DUE: Record<string, string> = { afternoon: "12:40", evening: "18:40" };
const hmToMin = (hm: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hm || ""); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

/* Sales Portal import rows: kept 7 days from the import, then deleted. */
const IMPORT_DAYS = 7;
const IMPORT_MAX_ROWS = 500;
const importRows = (rows: unknown) => {
  if (!Array.isArray(rows)) fail("Imported rows are missing.");
  if ((rows as any[]).length > IMPORT_MAX_ROWS) fail(`At most ${IMPORT_MAX_ROWS} rows per import.`);
  return rows as any[];
};
/** Delete imports older than 7 days. Without force, runs at most every 10 minutes per server. */
let lastImportSweep = 0;
export async function sweepLeadImports(force = false): Promise<number> {
  const now = Date.now();
  if (!force && now - lastImportSweep < 10 * 60000) return 0;
  lastImportSweep = now;
  return removeRowsAsync("crm_lead_imports", (r) => !r?.expiresAt || Date.parse(r.expiresAt) <= now);
}

/* ── create ──────────────────────────────────────────────────────────────── */
export async function beforeCreate(a: Actor, col: CrmCollection, data: any): Promise<{ data: any; existing?: any }> {
  const d = { ...data };
  if (col === "lead_imports") {
    d.rows = importRows(d.rows);
    d.saved = d.saved === undefined ? [] : importRows(d.saved);
    d.expiresAt = new Date(Date.now() + IMPORT_DAYS * 86400000).toISOString();
  }
  if (col === "salary_cuts") {
    d.amount = money(d.amount, "Cut amount");
    if (!isIsoDate(d.date)) d.date = officeDate();
    if (!String(d.emp || "").trim()) fail("Employee is required.");
    const u = await findUser({ name: d.emp }); if (u && !d.userId) d.userId = String(u.id);
    if (!d.via) d.via = "manual";
  }
  if (col === "staff_advances") {
    d.amount = money(d.amount, "Advance amount");
    if (!isIsoDate(d.date)) d.date = officeDate();
    if (!isAdmin(a) || !d.status) d.status = "Pending";
    if (d.status === "Approved") { d.month = officeDate().slice(0, 7); d.approvedAt = new Date().toISOString(); d.approvedBy = a.name; }
  }
  if (col === "staff_leaves") Object.assign(d, await validateLeave(a, d, null));
  if (col === "daily_updates") {
    const slot = String(d.slot || "");
    if (!SLOT_DUE[slot]) fail("Update slot must be afternoon or evening.");
    const now = officeNow();
    // The server stamps when it was sent; the browser's date/clock is ignored.
    if (!isAdmin(a) || !isIsoDate(d.date)) d.date = now.date;
    const existing = (await readAllAsync<any>("crm_daily_updates")).find((r) =>
      r.date === d.date && r.slot === slot && (String(r.empId || "") === String(d.empId || "x") || norm(r.emp) === norm(d.emp)));
    if (existing) return { data: d, existing };
    const due = hmToMin(String(d.due || SLOT_DUE[slot])) ?? 0;
    d.due = d.due || SLOT_DUE[slot];
    d.submittedAt = new Date().toISOString(); d.submittedTime = now.hm;
    d.late = d.date < now.date || now.minutes > due;
    d.status = "Submitted"; if (!d.review) d.review = "Pending";
  }
  if (col === "attendance") {
    if (!isIsoDate(d.date)) fail("Attendance date must be YYYY-MM-DD.");
    if (d.inTime && hmToMin(String(d.inTime)) === null) fail("Check-in time must be HH:MM.");
  }
  if (col === "targets") d.amount = money(d.amount, "Target", true);
  if (col === "staff" && d.salary !== undefined && d.salary !== "") d.salary = money(d.salary, "Salary", true);
  if (col === "staff") shiftRule(a, {}, d);
  if (col === "daily_tasks") return { data: applyDailyTaskRules(undefined, d) };
  return { data: d };
}

/* Working hours on the staff card (shiftStart / shiftEnd). Only the super
 * admin sets them; both blank = office default 10:00 – 18:00. */
function shiftRule(a: Actor, existing: any, d: any) {
  if (d.shiftStart === undefined && d.shiftEnd === undefined) return;
  const start = String(d.shiftStart ?? existing?.shiftStart ?? "").trim();
  const end = String(d.shiftEnd ?? existing?.shiftEnd ?? "").trim();
  const changed = start !== String(existing?.shiftStart ?? "").trim() || end !== String(existing?.shiftEnd ?? "").trim();
  if (!changed) return;
  if (a.role !== "super-admin") fail("Only the super admin can set working hours.");
  if (!start && !end) { d.shiftStart = ""; d.shiftEnd = ""; return; }
  const s = hmToMin(start), e = hmToMin(end);
  if (s === null || e === null) fail("Working hours need both a start and an end time (HH:MM).");
  if ((e as number) <= (s as number)) fail("The end time must be after the start time.");
  d.shiftStart = start; d.shiftEnd = end;
}

/* ── update ──────────────────────────────────────────────────────────────── */
export async function beforeUpdate(a: Actor, col: CrmCollection, existing: any, patch: any): Promise<any> {
  const p = { ...patch };
  if (col === "lead_imports") {
    if (p.rows !== undefined) p.rows = importRows(p.rows);
    if (p.saved !== undefined) p.saved = importRows(p.saved);
    delete p.expiresAt; // the 7 days always count from the import
  }
  if (col === "salary_cuts" && p.amount !== undefined) p.amount = money(p.amount, "Cut amount");
  if (col === "targets" && p.amount !== undefined) p.amount = money(p.amount, "Target", true);
  if (col === "staff" && p.salary !== undefined && p.salary !== "") p.salary = money(p.salary, "Salary", true);
  if (col === "staff") shiftRule(a, existing, p);

  if (col === "staff_advances") {
    if (p.amount !== undefined) p.amount = money(p.amount, "Advance amount");
    if (p.status && norm(p.status) !== norm(existing.status)) {
      if (norm(p.status) === "approved") { p.month = officeDate().slice(0, 7); p.approvedAt = new Date().toISOString(); p.approvedBy = a.name; }
      else { p.month = ""; }
    }
  }

  if (col === "staff_leaves") {
    const next = { ...existing, ...p };
    const statusChanged = p.status !== undefined && norm(p.status) !== norm(existing.status);
    const datesChanged = ["from", "to", "type"].some((k) => p[k] !== undefined && p[k] !== existing[k]);
    if (datesChanged) {
      if (norm(existing.status) !== "pending") fail("A processed leave cannot be changed. Reject it and apply again.");
      Object.assign(p, await validateLeave(a, next, existing));
    }
    if (statusChanged) {
      if (!isAdmin(a)) fail("Only an admin can approve or reject a leave.");
      if (norm(p.status) === "approved") {
        Object.assign(p, await approveLeave(a, next));
      } else {
        // Rejected / back to pending → any cut this leave created goes away.
        await removeRowsAsync("crm_salary_cuts", (c) => String(c.leaveId || "") === String(existing.id));
        p.approvedBy = ""; p.approvedAt = ""; p.cutAmount = 0;
      }
    }
  }

  if (col === "daily_updates") {
    // Content can be edited; when it was sent and whether it was late stay as stamped.
    if (!isAdmin(a)) { for (const k of ["date", "slot", "late", "submittedAt", "submittedTime", "emp", "empId"]) delete p[k]; }
    if (p.work !== undefined) p.editedAt = new Date().toISOString();
  }

  if (col === "daily_tasks") {
    // Sending the task again after "Rework" is a new submission: re-stamp time and lateness.
    const resubmit = norm(existing.status) === "rework" && norm(p.status) === "submitted";
    const base = resubmit ? { ...existing, submittedAt: "", submittedTime: "", late: false } : existing;
    return applyDailyTaskRules(base, p);
  }
  return p;
}

/** Runs after a successful update (side effects that need the saved row). */
export async function afterUpdate(_a: Actor, col: CrmCollection, before: any, after: any): Promise<void> {
  if ((col === "staff") && before?.name && after?.name && norm(before.name) !== norm(after.name)) {
    await renamePerson(before.name, after.name);
  }
}

/** Runs after a delete. */
export async function afterDelete(_a: Actor, col: CrmCollection, row: any): Promise<void> {
  // Deleting a leave's cut unlocks the leave so the admin can decide again.
  if (col === "salary_cuts" && row?.leaveId) {
    const leaves = await readAllAsync<any>("crm_staff_leaves");
    const l = leaves.find((x) => String(x.id) === String(row.leaveId));
    if (l && norm(l.status) === "approved") {
      await writeAllAsync("crm_staff_leaves", leaves.map((x) => (x.id === l.id
        ? { ...x, status: "Pending", approvedBy: "", approvedAt: "", cutAmount: 0, note: "Cut deleted — needs a new decision", updatedAt: new Date().toISOString() } : x)));
    }
  }
}

/* ── leave helpers ───────────────────────────────────────────────────────── */
async function validateLeave(a: Actor, l: any, current: any | null) {
  const type = String(l.type || "Full Day");
  if (!LEAVE_TYPES.includes(type)) fail("Leave type must be Full Day, Half Day or Sick Leave.");
  if (!isIsoDate(l.from)) fail("Leave start date is required.");
  const from = String(l.from);
  const to = type === "Half Day" ? from : (isIsoDate(l.to) ? String(l.to) : from);
  if (to < from) fail("The end date cannot be before the start date.");
  // 24-hour notice (date based): employees may not apply for today or the past.
  if (!isAdmin(a) && from < isoAdd(officeDate(), 1)) fail(`Leave must be applied at least a day in advance — the earliest date is ${isoAdd(officeDate(), 1)}.`);
  const who = { name: l.emp, id: l.empId };
  const leaves = await readAllAsync<any>("crm_staff_leaves");
  const clash = leaves.find((x) => (!current || String(x.id) !== String(current.id)) && norm(x.status) !== "rejected"
    && rowBelongsTo(x, who, ["emp"]) && !(String(x.to || x.from) < from || String(x.from) > to));
  if (clash) fail(`A leave for ${clash.from}${clash.to && clash.to !== clash.from ? ` → ${clash.to}` : ""} already exists (${clash.status}).`);
  const others = leaves.filter((x) => (!current || String(x.id) !== String(current.id)) && norm(x.status) === "approved" && rowBelongsTo(x, who, ["emp"]));
  const calc = leaveDays({ from, to, type }, others);
  return { type, from, to, days: calc.days, sandwich: calc.sandwich };
}

/**
 * Approve: one salary-cut row per calendar month the leave touches, so a leave
 * across a month end is charged in the right payroll. Idempotent via leaveId.
 */
async function approveLeave(a: Actor, l: any) {
  const who = { name: l.emp, id: l.empId };
  const leaves = await readAllAsync<any>("crm_staff_leaves");
  const others = leaves.filter((x) => String(x.id) !== String(l.id) && norm(x.status) === "approved" && rowBelongsTo(x, who, ["emp"]));
  const calc = leaveDays(l, others);
  // Work From Home is a working day: approved, recorded, never deducted.
  if (l.type === WFH) return { approvedBy: a.name, approvedAt: new Date().toISOString(), days: calc.days, sandwich: 0, cutAmount: 0, wfh: true };
  const user = await findUser(who);
  const base = await baseSalaryOf(l.emp, user?.username);
  const perDay = base / 30;
  const cuts = await readAllAsync<any>("crm_salary_cuts");
  if (cuts.some((c) => String(c.leaveId || "") === String(l.id))) return { approvedBy: a.name, approvedAt: new Date().toISOString(), days: calc.days, sandwich: calc.sandwich };

  const byMonth = new Map<string, string[]>();
  for (const d of calc.charged) { const m = d.slice(0, 7); byMonth.set(m, [...(byMonth.get(m) || []), d]); }
  const now = new Date().toISOString();
  const rows: any[] = [];
  let total = 0;
  for (const [, dates] of byMonth) {
    const days = l.type === "Half Day" ? 0.5 : dates.length;
    const amount = Math.round(perDay * days);
    total += amount;
    if (amount <= 0) continue;
    rows.push({
      id: genId("salary_cuts_"), emp: l.emp, userId: user ? String(user.id) : "", amount, days,
      cutType: l.type === "Half Day" ? "Half Day" : "Full Day (Absent)",
      reason: `Leave ${l.from}${l.to && l.to !== l.from ? ` → ${l.to}` : ""}${calc.sandwich ? " (Sandwich — Sunday included)" : ""}`,
      date: dates[0], leaveId: String(l.id), via: "leave", createdAt: now, updatedAt: now,
    });
  }
  if (rows.length) await writeAllAsync("crm_salary_cuts", [...rows, ...cuts]);
  return { approvedBy: a.name, approvedAt: now, days: calc.days, sandwich: calc.sandwich, cutAmount: total, salaryKnown: base > 0 };
}

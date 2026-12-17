// ─────────────────────────────────────────────────────────────────────────────
// salaryCut.ts — late aane par salary cut  (SERVER ONLY)
//
// Wahi rule jo pehle se chal raha hai (employeeRules.js):
//   10:10 ke baad check-in   → Half Day, cut = (salary / 30) / 2
//   6:00 PM se pehle check-out → utne minute ki salary cut
//
// CUMULATIVE, PAR SIRF US MAHINE KE ANDAR: naya cut bache hue paise me se
// katta hai. 25,000 me se is mahine 200 kat chuke hain, to agla 417 ka cut
// 24,800 me se katega → net 24,383. Isi liye us MAHINE ke saare cut jod kar
// `totalCut` banta hai aur net = base − totalCut.
//
// Mahina khatam, hisaab khatam — agle mahine ka net phir poori base salary se
// shuru hota hai. (Pehle sab mahine jud jaate the, to net 0 pe atak jaata tha.)
//
// Ek din me ek hi late-cut lagta hai — subah camera se aur phir manual check-in
// dono karne par dobara nahi katega (dono ka reason "For Late Attendance" hai,
// usi se pehchana jaata hai).
//
// Naam se milaan EXACT hota hai (case chhod kar). Purana client-side code
// substring se milata tha, jisse "Ravi" aur "Ravi patel" ek doosre se match ho
// jaate the aur ek ka cut doosre pe lag jaata tha.
// ─────────────────────────────────────────────────────────────────────────────
import { readAllAsync, writeAllAsync, genId } from "./db";
import { approvedLeaveOn, findUser, staffCardOf, type Person } from "./people";

const CUTS = "crm_salary_cuts";
const USERS = "crm_users";
const STAFF = "crm_staff";

export const LATE_CUT_REASON = "For Late Attendance";
// Salary set nahi hai to kuch maan kar mat chalo — 0 hi sach hai.
export const DEFAULT_SALARY = 0;

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** Row kis mahine ki hai — "2026-10" */
const monthOf = (row: any) => String(row?.date || row?.createdAt || "").slice(0, 7);

/** Ye row isi bande ka hai? — naam ya username, exact (case chhod kar). */
const isSamePerson = (row: any, name: string, username?: string, userId?: string) => {
  // Ids first (two people can share a name); names exact, case-insensitive.
  if (userId && row?.userId) return String(row.userId) === String(userId);
  const keys = [norm(row?.emp), norm(row?.name), norm(row?.username)].filter(Boolean);
  const want = [norm(name), norm(username)].filter(Boolean);
  return keys.some((k) => want.includes(k));
};
const isSunday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() === 0;

/* Office timing 10:00 AM – 6:00 PM (8 ghante). */
export const OFFICE_START = 10 * 60;        // 10:00
export const HALFDAY_AFTER = 10 * 60 + 10;  // 10:10 ke baad check-in → Half Day
export const OFFICE_END = 18 * 60;          // 6:00 PM
export const EARLY_CUT_REASON = "For Early Check-Out";

/* Per-employee timing, set by the super admin on the staff card as
 * shiftStart / shiftEnd ("HH:MM"). Late = after start + LATE_GRACE minutes.
 * No timing on the card → the office default 10:00 – 18:00. */
export const LATE_GRACE = 10;
export type Shift = { start: number; end: number; lateAfter: number };
export const DEFAULT_SHIFT: Shift = { start: OFFICE_START, end: OFFICE_END, lateAfter: HALFDAY_AFTER };
export const hmToMin = (v: unknown): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? "").trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return Number(m[1]) * 60 + Number(m[2]);
};
export const minToHm = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
export function shiftFrom(card: any): Shift {
  const start = hmToMin(card?.shiftStart);
  const end = hmToMin(card?.shiftEnd);
  if (start === null || end === null || end <= start) return DEFAULT_SHIFT;
  return { start, end, lateAfter: start + LATE_GRACE };
}
export async function shiftOf(p: Person): Promise<Shift> {
  try { return shiftFrom(await staffCardOf(p)); } catch { return DEFAULT_SHIFT; }
}
/** 660 → "11:00 AM", for messages. */
export const shiftLabel = (n: number) => {
  const h = Math.floor(n / 60), m = n % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

/**
 * Late aane par kitna katega.
 *   minutes  — office time, aadhi raat se minute (10:15 → 615)
 *   10:10 tak theek, uske baad Half Day = (salary / 30) / 2
 */
export function lateCutFor(minutes: number, baseSalary: number, shift: Shift = DEFAULT_SHIFT): { amount: number; halfDay: boolean } {
  if (minutes <= shift.lateAfter) return { amount: 0, halfDay: false };
  const daily = (Number(baseSalary) || DEFAULT_SALARY) / 30;
  return { amount: Math.round(daily / 2), halfDay: true };
}

/**
 * 6 PM se pehle check-out → jitne minute pehle gaya utne ki salary cut.
 * Ek minute = (salary / 30) / 480. Us din ka kul cut ek din ki salary se zyada nahi.
 */
export function earlyCutFor(outMinutes: number, baseSalary: number, alreadyToday = 0, shift: Shift = DEFAULT_SHIFT): number {
  if (outMinutes >= shift.end) return 0;
  const daily = (Number(baseSalary) || DEFAULT_SALARY) / 30;
  const short = shift.end - Math.max(outMinutes, shift.start);
  const amount = Math.round((daily * short) / (shift.end - shift.start));
  return Math.max(0, Math.min(amount, Math.round(daily) - alreadyToday));
}

/** Us bande ki base salary — user row, warna staff row, warna default. */
export async function baseSalaryOf(name: string, username?: string): Promise<number> {
  const [users, staff] = await Promise.all([
    readAllAsync<any>(USERS),
    readAllAsync<any>(STAFF),
  ]);
  const u = users.find((r) => isSamePerson(r, name, username));
  const s = staff.find((r) => isSamePerson(r, name, username));
  return Number(u?.salary) || Number(s?.salary) || DEFAULT_SALARY;
}

export type CutResult = {
  applied: boolean;
  reason?: "already-cut-today" | "no-cut-needed";
  amount: number;
  totalCut: number;
  netSalary: number;
  baseSalary: number;
};

/**
 * Late cut lagao (agar banta ho aur aaj pehle se na laga ho).
 * Attendance kabhi nahi rukti — ye fail bhi ho jaye to bas cut nahi lagta.
 */
export async function applyLateCut(opts: {
  name: string;
  username?: string;
  minutes: number;      // office time, minutes
  date: string;         // YYYY-MM-DD
  /* Early check-out ke liye: amount pehle se nikala hua aur alag reason */
  amount?: number;
  reason?: string;
  via?: string;
}): Promise<CutResult> {
  const { name, username, minutes, date } = opts;
  const reason = opts.reason || LATE_CUT_REASON;
  const user = await findUser({ name, username });
  const userId = user ? String(user.id) : "";

  const baseSalary = await baseSalaryOf(name, username);
  const amount = opts.amount ?? lateCutFor(minutes, baseSalary, await shiftOf({ id: userId, name, username })).amount;

  const cuts = await readAllAsync<any>(CUTS);
  // Sirf ISI MAHINE ke cut jodte hain. Pehle saare mahine jud jaate the,
  // isliye do-teen mahine late aane par net 0 pe atak jaata tha aur naya
  // mahina shuru hone par bhi wahi 0 dikhta rehta tha.
  const month = String(date).slice(0, 7);
  const mine = cuts.filter(
    (c) => isSamePerson(c, name, username, userId) && monthOf(c) === month,
  );
  const existingSum = mine.reduce((s, c) => s + (Number(c.amount) || 0), 0);

  // Sunday is not a working day, and a day already covered by an approved
  // leave is already charged — no late / early cut on top.
  const onLeave = amount > 0 && !isSunday(date) ? await approvedLeaveOn({ id: userId, name, username }, date) : null;
  if (amount <= 0 || isSunday(date) || onLeave) {
    return {
      applied: false, reason: "no-cut-needed", amount: 0,
      totalCut: existingSum, netSalary: Math.max(0, baseSalary - existingSum), baseSalary,
    };
  }

  // Aaj isi reason ka cut pehle se laga hai? (dobara na kate)
  const alreadyToday = mine.some((c) =>
    String(c.date) === date && norm(c.reason) === norm(reason));
  if (alreadyToday) {
    return {
      applied: false, reason: "already-cut-today", amount: 0,
      totalCut: existingSum, netSalary: Math.max(0, baseSalary - existingSum), baseSalary,
    };
  }

  // ── naya cut ──────────────────────────────────────────────────────────────
  const now = new Date().toISOString();
  const row = {
    id: genId("salary_cuts_"),
    emp: name,
    userId,
    amount,
    reason,
    date,
    via: opts.via || "face",
    createdAt: now,
    updatedAt: now,
  };
  await writeAllAsync(CUTS, [row, ...cuts]);

  // Cumulative — purane cut + naya, base me se ghatao (yaani bache hue paise
  // me se hi ye naya cut gaya).
  const totalCut = existingSum + amount;
  const netSalary = Math.max(0, baseSalary - totalCut);

  // User aur staff dono rows par wahi hisaab, taaki har screen ek jaisa dikhe.
  await Promise.all([
    patchRows(USERS, name, username, { salaryCut: totalCut, netSalary, cutMonth: month, cutReason: reason }),
    patchRows(STAFF, name, username, { salaryCut: totalCut, netSalary, cutMonth: month, cutReason: reason }),
  ]);

  return { applied: true, amount, totalCut, netSalary, baseSalary };
}

async function patchRows(col: string, name: string, username: string | undefined, patch: Record<string, any>) {
  try {
    const rows = await readAllAsync<any>(col);
    let touched = false;
    const next = rows.map((r) => {
      if (!isSamePerson(r, name, username)) return r;
      touched = true;
      return { ...r, ...patch, updatedAt: new Date().toISOString() };
    });
    if (touched) await writeAllAsync(col, next);
  } catch (e) {
    console.error(`salaryCut: ${col} update fail`, e);
  }
}

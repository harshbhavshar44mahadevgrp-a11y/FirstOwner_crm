// ─────────────────────────────────────────────────────────────────────────────
// salaryCut.ts — late aane par salary cut  (SERVER ONLY)
//
// Wahi rule jo pehle se chal raha hai (employeeRules.js):
//   10:10 ke baad  → ₹200 cut, status Present (LATE mark)
//   10:20 ke baad  → Half Day, cut = (salary / 30) / 2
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
const isSamePerson = (row: any, name: string, username?: string) => {
  const keys = [norm(row?.emp), norm(row?.name), norm(row?.username)].filter(Boolean);
  const want = [norm(name), norm(username)].filter(Boolean);
  return keys.some((k) => want.includes(k));
};

/**
 * Late aane par kitna katega.
 *   minutes  — office time, aadhi raat se minute (10:15 → 615)
 */
export function lateCutFor(minutes: number, baseSalary: number): { amount: number; halfDay: boolean } {
  if (minutes <= 610) return { amount: 0, halfDay: false };           // 10:10 tak — theek hai
  if (minutes <= 620) return { amount: 200, halfDay: false };         // 10:10–10:20 — ₹200
  const daily = (Number(baseSalary) || DEFAULT_SALARY) / 30;          // 10:20 ke baad — aadhe din ki salary
  return { amount: Math.round(daily / 2), halfDay: true };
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
}): Promise<CutResult> {
  const { name, username, minutes, date } = opts;

  const baseSalary = await baseSalaryOf(name, username);
  const { amount } = lateCutFor(minutes, baseSalary);

  const cuts = await readAllAsync<any>(CUTS);
  // Sirf ISI MAHINE ke cut jodte hain. Pehle saare mahine jud jaate the,
  // isliye do-teen mahine late aane par net 0 pe atak jaata tha aur naya
  // mahina shuru hone par bhi wahi 0 dikhta rehta tha.
  const month = String(date).slice(0, 7);
  const mine = cuts.filter(
    (c) => isSamePerson(c, name, username) && monthOf(c) === month,
  );
  const existingSum = mine.reduce((s, c) => s + (Number(c.amount) || 0), 0);

  if (amount <= 0) {
    return {
      applied: false, reason: "no-cut-needed", amount: 0,
      totalCut: existingSum, netSalary: Math.max(0, baseSalary - existingSum), baseSalary,
    };
  }

  // Aaj ka late-cut pehle se laga hai? (camera + manual dono se dobara na kate)
  const alreadyToday = mine.some((c) =>
    String(c.date) === date && norm(c.reason).includes("late attendance"));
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
    amount,
    reason: LATE_CUT_REASON,
    date,
    via: "face",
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
    patchRows(USERS, name, username, { salaryCut: totalCut, netSalary, cutMonth: month, cutReason: LATE_CUT_REASON }),
    patchRows(STAFF, name, username, { salaryCut: totalCut, netSalary, cutMonth: month, cutReason: LATE_CUT_REASON }),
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

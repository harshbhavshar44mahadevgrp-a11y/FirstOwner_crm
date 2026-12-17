// ─────────────────────────────────────────────────────────────────────────────
// people.ts — who is who, and the leave rules (SERVER ONLY)
//
// Most staff records (attendance, salary cuts, leaves, updates…) are keyed by
// the person's NAME. This module is the one place that decides whether a row
// belongs to a person, renames them everywhere when their name changes, and
// counts leave days (the same rule the frontend shows: Sundays are free unless
// sandwiched between a Saturday and a Monday of leave).
// ─────────────────────────────────────────────────────────────────────────────
import { readAllAsync, writeAllAsync } from "./db";

export const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

export type Person = { id?: string; name?: string; username?: string };

const ID_FIELDS = ["userId", "empId", "bdeId", "assignedToId", "assigneeId", "staffId", "ownerId"];
const NAME_FIELDS = ["emp", "employee", "name", "username", "leadBy", "assignedTo", "bdeName", "requestedBy", "forUser", "createdBy", "staff"];

/** Does this row belong to the person? Ids first; names exact (case-insensitive). */
export function rowBelongsTo(row: any, p: Person, nameFields: string[] = NAME_FIELDS): boolean {
  if (!row || !p) return false;
  const id = String(p.id || "");
  if (id) for (const k of ID_FIELDS) if (row[k] && String(row[k]) === id) return true;
  const want = [norm(p.name), norm(p.username)].filter(Boolean);
  if (!want.length) return false;
  return nameFields.some((k) => row[k] && want.includes(norm(row[k])));
}

/** Resolve a person (user row) by id, username or name. */
export async function findUser(p: Person): Promise<any | null> {
  const users = await readAllAsync<any>("crm_users");
  const id = String(p.id || "");
  return users.find((u) => (id && String(u.id) === id)
    || (p.username && norm(u.username) === norm(p.username))
    || (p.name && norm(u.name) === norm(p.name))) || null;
}

/* ── rename ────────────────────────────────────────────────────────────────
 * Name-keyed rows follow the person when their name changes, otherwise payroll
 * and history silently lose them. */
const RENAME_TARGETS: Array<[string, string[]]> = [
  ["crm_salary_cuts", ["emp"]], ["crm_attendance", ["emp"]], ["crm_staff_leaves", ["emp"]],
  ["crm_staff_advances", ["emp"]], ["crm_daily_updates", ["emp"]], ["crm_staff_reports", ["emp"]],
  ["crm_incentives", ["emp"]], ["crm_daily_tasks", ["assignedTo", "assignedBy"]],
  ["crm_targets", ["name"]], ["crm_work_sessions", ["name"]], ["crm_bde_leads", ["bdeName"]],
  ["crm_leads", ["leadBy", "assignedTo"]], ["crm_notifications", ["forUser"]],
];
export async function renamePerson(oldName: string, newName: string): Promise<number> {
  const from = norm(oldName), to = String(newName || "").trim();
  if (!from || !to || from === norm(to)) return 0;
  let touched = 0;
  for (const [col, fields] of RENAME_TARGETS) {
    try {
      const rows = await readAllAsync<any>(col);
      let any = false;
      const next = rows.map((r) => {
        const hit = fields.filter((f) => norm(r[f]) === from);
        if (!hit.length) return r;
        any = true; touched++;
        const patch: any = {};
        for (const f of hit) patch[f] = to;
        return { ...r, ...patch };
      });
      if (any) await writeAllAsync(col, next);
    } catch (e) { console.error(`rename: ${col} fail`, e); }
  }
  return touched;
}

/* ── leave rules ─────────────────────────────────────────────────────────── */
export const LEAVE_TYPES = ["Full Day", "Half Day", "Sick Leave", "Work From Home"];
export const WFH = "Work From Home";
export const WORK_MODES = ["Office", "Work from home", "Hybrid"];

const isoAdd = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const dow = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = Sunday
export const isIsoDate = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

/** Every date of a leave (Half Day = its first date only). Capped at a year. */
export function leaveDates(l: { from?: string; to?: string; type?: string }): string[] {
  if (!isIsoDate(l?.from)) return [];
  const from = String(l.from);
  const to = l.type === "Half Day" || !isIsoDate(l.to) || String(l.to) < from ? from : String(l.to);
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 366; d = isoAdd(d, 1)) out.push(d);
  return out;
}

/**
 * Chargeable days. Sundays are not counted unless the person is also on leave
 * on the Saturday before AND the Monday after (sandwich). `others` are the same
 * person's other APPROVED leaves, so a Saturday and a Monday applied separately
 * still catch the Sunday — but only once.
 */
export function leaveDays(l: { from?: string; to?: string; type?: string }, others: any[] = []) {
  if (l?.type === "Half Day") { const dates = leaveDates(l); return { days: dates.length ? 0.5 : 0, sandwich: 0, dates, charged: dates }; }
  const mine = leaveDates(l);
  const onLeave = new Set(mine);
  for (const o of others) for (const d of leaveDates(o)) onLeave.add(d);
  let days = 0, sandwich = 0;
  const charged: string[] = [];
  for (const d of mine) if (dow(d) !== 0) { days++; charged.push(d); }
  const sundays = new Set<string>();
  for (const d of mine) {
    if (dow(d) === 0) sundays.add(d);
    if (dow(d) === 6) sundays.add(isoAdd(d, 1));
    if (dow(d) === 1) sundays.add(isoAdd(d, -1));
  }
  // A Sunday already charged by one of the other (approved) leaves is not charged again.
  const alreadyCharged = new Set<string>();
  for (const o of others) {
    const od = leaveDates(o); const set = new Set(od);
    for (const d of od) {
      if (dow(d) === 6 && set.has(isoAdd(d, 2))) alreadyCharged.add(isoAdd(d, 1));
      if (dow(d) === 0) alreadyCharged.add(d);
    }
  }
  for (const s of sundays) {
    if (alreadyCharged.has(s)) continue;
    if (onLeave.has(isoAdd(s, -1)) && onLeave.has(isoAdd(s, 1))) { days++; sandwich++; charged.push(s); }
  }
  return { days, sandwich, dates: mine, charged: charged.sort() };
}

/** Approved leave (if any) covering a date for this person. WFH is work, not leave, so it is excluded. */
export async function approvedLeaveOn(p: Person, date: string): Promise<any | null> {
  const leaves = await readAllAsync<any>("crm_staff_leaves");
  return leaves.find((l) => norm(l.status) === "approved" && l.type !== WFH && rowBelongsTo(l, p, ["emp"]) && leaveDates(l).includes(date)) || null;
}
/** Approved Work-From-Home request covering a date. */
export async function approvedWfhOn(p: Person, date: string): Promise<any | null> {
  const leaves = await readAllAsync<any>("crm_staff_leaves");
  return leaves.find((l) => norm(l.status) === "approved" && l.type === WFH && rowBelongsTo(l, p, ["emp"]) && leaveDates(l).includes(date)) || null;
}
/** The person's staff card (work mode, sub-role). */
export async function staffCardOf(p: Person): Promise<any | null> {
  const rows = await readAllAsync<any>("crm_staff");
  const id = String(p.id || "");
  return rows.find((s) => (id && String(s.id) === id) || (p.username && norm(s.username) === norm(p.username)) || (p.name && norm(s.name) === norm(p.name))) || null;
}

/** Office "today" in the CRM timezone, as YYYY-MM-DD. */
export function officeDate(at = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: process.env.CRM_TIMEZONE || "Asia/Kolkata" }).format(at);
}

/** Staff card sub-role is "MetaAds" — they work in the Meta Ads Center. */
export async function isMetaAdsPerson(p: Person): Promise<boolean> {
  return norm((await staffCardOf(p))?.role) === "metaads";
}

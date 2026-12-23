// ─────────────────────────────────────────────────────────────────────────────
// crmStore.ts — the CRM's server-side data layer (SERVER ONLY).
//
// Every CRM section (leads, clients, staff, accounts, …) is a "collection" of
// rows. All of them go through the same generic CRUD here, so adding a section
// is one line in CRM_COLLECTIONS — no new API route needed.
//
// STORAGE IS SWAPPABLE. Today rows live in JSON files via db.ts. When Supabase
// credentials are added (SUPABASE_URL + SUPABASE_SERVICE_KEY in .env), only the
// adapter below changes — every API route and CRM page keeps working unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { readAll, readAllAsync, writeAll, writeAllAsync, genId } from "./db";

// Every CRM section that is server-backed. The value is the storage key.
// Adding a section here instantly gives it a working API.
export const CRM_COLLECTIONS = {
  leads: "crm_leads",
  customers: "crm_customers",
  staff: "crm_staff",
  // BDE Desk — BDE remote se jitni leads se baat karte hain unki entries
  bde_leads: "crm_bde_leads",
  // Sales Portal — work-from-home start/end of day + heartbeat (idle tracking)
  work_sessions: "crm_work_sessions",
  // Sales Portal import: rows from a BDE's Excel/CSV waiting to be added as leads.
  // One row per BDE; deleted automatically 7 days after the import (crmRules.ts).
  lead_imports: "crm_lead_imports",
  // Staff Management ke baaki tabs — pehle ye CRM ke file-seed se aate the,
  // ab server-backed taaki purana data live dikhe.
  staff_reports: "crm_staff_reports",
  // [NEW] Daily Work Update — employee din me 2 baar (12:40 PM / 6:40 PM)
  // apna kaam ka update deta hai, admin use review karta hai.
  daily_updates: "crm_daily_updates",
  // [NEW] Daily Work Tasks — super-admin / admin roz ka kaam assign karte hain,
  // employee (aur admin) use apne "Daily Work" page pe dekhte hain aur shaam ko
  // submit karte hain. Submit hote hi admin + super-admin ko details milti hain.
  daily_tasks: "crm_daily_tasks",
  attendance: "crm_attendance",
  staff_leaves: "crm_staff_leaves",
  staff_advances: "crm_staff_advances",
  salary_cuts: "crm_salary_cuts",
  incentives: "crm_incentives",
  users: "crm_users",
  approvals: "crm_approvals",
  vendors: "crm_vendors",
  payments: "crm_payments",
  receipts: "crm_receipts",
  banking: "crm_banking",
  expenses: "crm_expenses",
  quotations: "crm_quotations",
  invoices: "crm_invoices",
  special_groups: "crm_special_groups",
  // Har special form ke participant submissions (Special Form Report tab)
  special_submissions: "crm_special_submissions",
  activity_log: "crm_activity_log",
  notifications: "crm_notifications",
  // Internal Chat — CRM users ke beech one-to-one private messages
  chat_messages: "crm_chat_messages",
  // Share-link analytics — link ke open / view / download / inquiry events
  link_events: "crm_link_events",
  // Reports workspace — har row me `report` field (participant/account/vendor/
  // refund/salary/pnl), isliye page ?report=<id> filter se apni rows leta hai.
  reports: "crm_reports",
  // Accounts — Owner & Partner master
  owners: "crm_owners",
  // Masters jo pehle sirf browser ki memory me the (reload pe edit gayab)
  expense_categories: "crm_expense_categories",
  master_data: "crm_master_data",
  company_profile: "crm_company_profile",
  // Clients & Accounts → Registration tab (public /services form yahin likhta hai)
  customer_registrations: "crm_customer_registrations",
  // Paid SMS — log + gateway settings
  sms_logs: "crm_sms_logs",
  sms_settings: "crm_sms_settings",
  // System Health — har check ka latest result
  system_health: "crm_system_health",
  // Accounts — legacy system se migrate hue masters/registers
  parties: "crm_parties",                 // Party Master (customer/vendor/lender/owner ledger)
  ledger_heads: "crm_ledger_heads",       // Ledger Head Master (asset/liability/income/expense/capital)
  income_categories: "crm_income_categories", // Income Category Master
  refunds: "crm_refunds",                 // Refund Register (received/paid)
  claims: "crm_claims",                   // Claim Forms (travel/food/equipment reimbursement)
  subscriptions: "crm_subscriptions",     // Recurring tools / SaaS subscriptions master
  // Cancellation flow — client credit notes (agle order me adjust hote hain)
  credit_notes: "crm_credit_notes",
  // Marketing ROI — source-wise monthly ad spend (manual entry)
  marketing_spend: "crm_marketing_spend",
  // Batch 3 — standard-CRUD collections
  wa_templates: "crm_wa_templates",   // WhatsApp templates library
  feedback: "crm_feedback",           // Post-delivery project feedback + ratings
  waitlist: "crm_waitlist",           // Service waitlist (slots full hone par)
  targets: "crm_targets",             // Employee monthly targets
  // Brochure Studio — employee ka banaya customized service brochure.
  // Row me form data + rendered HTML dono rehte hain, aur har brochure ka
  // ek public share link hota hai: /b/<id>
  brochures: "crm_brochures",
  // WhatsApp Agent Data
  whatsapp_journeys: "crm_whatsapp_journeys",
  whatsapp_chats: "crm_whatsapp_chats",
  whatsapp_rules: "crm_whatsapp_rules",
  // Meta Ads Data
  meta_campaigns: "crm_meta_campaigns",
  meta_spend: "crm_meta_spend",
  // Super Admin Vouchers
  owner_vouchers: "crm_owner_vouchers",
} as const;

export type CrmCollection = keyof typeof CRM_COLLECTIONS;

export const isCrmCollection = (v: unknown): v is CrmCollection =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(CRM_COLLECTIONS, v);

export type CrmRow = {
  id: string;
  createdAt: string;
  updatedAt?: string;
  [k: string]: any;
};

// ── storage adapter ──────────────────────────────────────────────────────────
// Swap the two functions below to move the whole CRM onto another database.
const storageKey = (c: CrmCollection) => CRM_COLLECTIONS[c];

function loadRows(c: CrmCollection): CrmRow[] {
  return readAll<CrmRow>(storageKey(c));
}
async function loadRowsAsync(c: CrmCollection): Promise<CrmRow[]> {
  return await readAllAsync<CrmRow>(storageKey(c));
}
function saveRows(c: CrmCollection, rows: CrmRow[]): void {
  writeAll(storageKey(c), rows);
}
async function saveRowsAsync(c: CrmCollection, rows: CrmRow[]): Promise<void> {
  await writeAllAsync(storageKey(c), rows);
}

// ── generic CRUD ─────────────────────────────────────────────────────────────

// List rows, newest first. `filter` matches exact field values (all must match).
export function listRows(c: CrmCollection, filter?: Record<string, any>): CrmRow[] {
  let rows = loadRows(c);
  if (filter) {
    const pairs = Object.entries(filter).filter(([, v]) => v !== undefined && v !== null && v !== "");
    if (pairs.length) {
      rows = rows.filter((r) => pairs.every(([k, v]) => String(r[k] ?? "") === String(v)));
    }
  }
  return rows.sort((a, b) => (String(a.createdAt) < String(b.createdAt) ? 1 : -1));
}

export async function listRowsAsync(c: CrmCollection, filter?: Record<string, any>): Promise<CrmRow[]> {
  let rows = await loadRowsAsync(c);
  if (filter) {
    const pairs = Object.entries(filter).filter(([, v]) => v !== undefined && v !== null && v !== "");
    if (pairs.length) {
      rows = rows.filter((r) => pairs.every(([k, v]) => String(r[k] ?? "") === String(v)));
    }
  }
  return rows.sort((a, b) => (String(a.createdAt) < String(b.createdAt) ? 1 : -1));
}

export function getRow(c: CrmCollection, id: string): CrmRow | undefined {
  return loadRows(c).find((r) => String(r.id) === String(id));
}

export async function getRowAsync(c: CrmCollection, id: string): Promise<CrmRow | undefined> {
  const rows = await loadRowsAsync(c);
  return rows.find((r) => String(r.id) === String(id));
}

export async function createRow(c: CrmCollection, data: Record<string, any>): Promise<CrmRow> {
  const rows = await loadRowsAsync(c);
  const now = new Date().toISOString();
  // Strip client-supplied id/timestamps — the server owns those unless explicit id provided.
  const { createdAt: _c, updatedAt: _u, ...clean } = data || {};
  const rowId = String(clean.id || genId(`${c}_`));
  const row: CrmRow = { ...clean, id: rowId, createdAt: now, updatedAt: now };

  const idx = rows.findIndex((r) => String(r.id) === String(rowId));
  if (idx !== -1) {
    rows[idx] = row;
  } else {
    rows.unshift(row);
  }
  await saveRowsAsync(c, rows);
  return row;
}

/** Put a row from the Recycle Bin back exactly as it was (same id and
 * createdAt), so a restored lead does not look like a new one. */
export async function restoreRow(c: CrmCollection, row: Record<string, any>): Promise<CrmRow> {
  const rows = await loadRowsAsync(c);
  const back: CrmRow = { ...row, id: String(row.id || genId(`${c}_`)), updatedAt: new Date().toISOString() } as CrmRow;
  const idx = rows.findIndex((r) => String(r.id) === back.id);
  if (idx !== -1) rows[idx] = back; else rows.unshift(back);
  await saveRowsAsync(c, rows);
  return back;
}

export async function updateRow(c: CrmCollection, id: string, patch: Record<string, any>): Promise<CrmRow | null> {
  const rows = await loadRowsAsync(c);
  const i = rows.findIndex((r) => String(r.id) === String(id));
  if (i === -1) return null;
  const { id: _i, createdAt: _c, ...clean } = patch || {};
  rows[i] = { ...rows[i], ...clean, updatedAt: new Date().toISOString() };
  await saveRowsAsync(c, rows);
  return rows[i];
}

// Collections jinka trash rakhna bekaar hai (log/derived data — restore ka
// koi matlab nahi). Baaki sabki deleted rows Recycle Bin me 30 din rehti hain.
const NO_TRASH: Partial<Record<CrmCollection, true>> = {
  activity_log: true, link_events: true, chat_messages: true,
  notifications: true, system_health: true, sms_logs: true, lead_imports: true,
};

export async function deleteRow(c: CrmCollection, id: string, deletedBy?: string): Promise<boolean> {
  const rows = await loadRowsAsync(c);
  const victim = rows.find((r) => String(r.id) === String(id));
  const next = rows.filter((r) => String(r.id) !== String(id));
  if (next.length === rows.length) return false;
  // Delete se pehle Recycle Bin me archive — galti se delete hui row 30 din
  // wapas laayi ja sakti hai. (writeAll ke atomic + backup ke upar ek aur layer.)
  if (victim && !NO_TRASH[c]) {
    try {
      const trash = await readAllAsync<any>("crm_trash");
      trash.unshift({
        id: genId("trash_"),
        collection: c,
        deletedAt: new Date().toISOString(),
        deletedBy: deletedBy || "",
        row: victim,
        label: victim.name || victim.customer || victim.title || victim.regNo || victim.service || String(victim.id),
      });
      await writeAllAsync("crm_trash", trash.slice(0, 500), trash);
    } catch { /* archive fail ho to bhi delete hone dena */ }
  }
  await writeAllAsync(storageKey(c), next, rows);
  return true;
}

export async function seedRowsAsync(c: CrmCollection, rows: Record<string, any>[]): Promise<CrmRow[]> {
  const now = new Date().toISOString();
  const seeded: CrmRow[] = (rows || []).map((r, i) => ({
    ...r,
    id: r.id !== undefined && r.id !== null ? String(r.id) : genId(`${c}_`),
    createdAt: r.createdAt || new Date(Date.now() - i * 1000).toISOString(),
    updatedAt: now,
  }));
  await saveRowsAsync(c, seeded);
  return seeded;
}

export function countRows(c: CrmCollection): number {
  return loadRows(c).length;
}

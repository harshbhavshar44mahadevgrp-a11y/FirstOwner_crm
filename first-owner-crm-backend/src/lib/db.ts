// ─────────────────────────────────────────────────────────────────────────────
// db.ts — tiny JSON-file data store (SERVER ONLY). No external DB needed.
// Data lives in <project>/data/<collection>.json. Reliable for a small club;
// swap this file for a real DB later without touching the API routes.
//   ⚠️ Never import this from a client component (it uses node:fs).
//
// Safety: writes are ATOMIC (temp file + rename, so a reader never sees a
// half-written/empty file) and every write keeps a one-step-back backup
// (<collection>.bak.json). If the main file is ever missing/empty/corrupt,
// readAll() automatically recovers from the backup instead of returning [].
// This prevents an accidental wipe from destroying the club's data.
// ─────────────────────────────────────────────────────────────────────────────
import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const ALLOWED = new Set([
  "members", "proofs", "bookings", "inquiries", "blogposts", "pages", "seo",
  "cms_packages", "cms_offers", "cms_reviews", "cms_team", "cms_gallery", "cms_videos",
  "cms_category", "cms_season", "cms_location", "cms_branch", "cms_job", "cms_banner",
  "cms_terms", "cms_faq", "cms_safety", "cms_stats", "cms_customers",
  "settings", "whatsapp_config", "voice_config", "destinations",
  // Employee profiles shown on /team (written in the CRM, approved by super-admin)
  "team_profiles",
  "paid_bookings", "booking_persons", "payment_events",
  // CRM collections (see src/lib/crmStore.ts — CRM_COLLECTIONS)
  "crm_leads", "crm_customers", "crm_staff", "crm_users",
  "crm_approvals", "crm_vendors", "crm_payments", "crm_receipts", "crm_banking",
  "crm_expenses", "crm_quotations", "crm_invoices", "crm_special_groups",
  "crm_activity_log", "crm_notifications",
  // Staff Management tabs
  "crm_staff_reports", "crm_attendance",
  "crm_daily_updates",  // Daily Work Update (12:40 PM / 6:40 PM slots)
  "crm_daily_tasks",    // Daily Work Tasks (admin assign kare, team submit kare)
  "crm_staff_leaves", "crm_staff_advances", "crm_incentives",
  // Meta Ads Center — saved ad-account credentials (token encrypted)
  "crm_meta_account",
  // Media Library — server par rakhi photos/videos ka index (bytes uploads/ me)
  "crm_media",
  // Special Form Report — participant submissions per special form
  "crm_special_submissions",
  // Reports workspace — ek hi collection, har row me `report` field batata hai
  // kaunsa report hai (participant / account / vendor / refund / salary / pnl).
  "crm_reports",
  // Accounts — Owner & Partner master
  "crm_owners",
  // Masters jo pehle sirf browser me rehte the (edit reload pe gayab ho jaata tha)
  "crm_expense_categories", "crm_master_data", "crm_company_profile",
  // Clients & Accounts → Registration tab (public /services inquiry form)
  "crm_customer_registrations",
  // Paid SMS — bheje gaye SMS ka log + gateway settings
  "crm_sms_logs", "crm_sms_settings",
  // System Health — har check ka latest result
  "crm_system_health",
  // Ye do CRM_COLLECTIONS me the par yahan chhoot gaye the → API "unknown
  // collection" phenk deti thi.
  "crm_chat_messages", "crm_link_events",
  // Accounts — legacy migration ke naye masters/registers
  "crm_parties", "crm_ledger_heads", "crm_income_categories",
  "crm_refunds", "crm_claims", "crm_subscriptions",
  // Cancellation flow — client ke naam bana hua credit (agle order me adjust)
  "crm_credit_notes",
  // Marketing ROI — har source ka monthly ad-spend (manual entry, API nahi chahiye)
  "crm_marketing_spend",
  // Batch 3 features:
  "crm_wa_templates",   // WhatsApp message templates (variable substitution)
  "crm_feedback",       // Post-delivery client feedback + ratings
  "crm_waitlist",       // Service slots full hone par waiting clients
  "crm_targets",        // Employee monthly targets (orders/revenue)
  "crm_brochures",      // Brochure Studio — client ko bheje gaye customized brochures
  "crm_trash",          // Soft-deleted rows (Recycle Bin — 30 din)
  "crm_login_history",  // Login records (security)
  // Office Network Login Restriction (src/lib/officeNetwork.ts)
  "crm_allowed_office_ips", // Office ke public static IP / CIDR whitelist
  "crm_office_network",     // Us feature ka single config row (id: "config")
]);

function ensureDir() {
  try { if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}
}
function fileFor(col: string) {
  if (!ALLOWED.has(col)) throw new Error(`unknown collection: ${col}`);
  return path.join(DATA_DIR, `${col}.json`);
}
const bakFor = (col: string) => path.join(DATA_DIR, `${col}.bak.json`);

// Parse a JSON array; returns null if the text is not a valid array.
function parseRows(raw: string): any[] | null {
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}
// Read rows from a file path, or null if missing / empty / corrupt.
function readFile(f: string): any[] | null {
  try {
    if (!fs.existsSync(f)) return null;
    const raw = fs.readFileSync(f, "utf8").trim();
    if (!raw) return null;
    return parseRows(raw);
  } catch {
    return null;
  }
}

export function readAll<T = any>(col: string): T[] {
  ensureDir();
  const rows = readFile(fileFor(col));
  if (rows) return rows as T[];
  // Main file missing / empty / corrupt — try to recover from the backup so a
  // transient wipe never returns empty data (which a later write would persist).
  const bak = readFile(bakFor(col));
  if (bak && bak.length) return bak as T[];
  return [];
}

export function writeAll(col: string, rows: any[]): void {
  ensureDir();
  const f = fileFor(col);
  const data = JSON.stringify(rows, null, 2);
  // Back up the current good file before overwriting it.
  try {
    const cur = readFile(f);
    if (cur && cur.length) fs.copyFileSync(f, bakFor(col));
  } catch {}
  // Atomic write: write to a temp file, then rename over the target. rename is
  // atomic on the same filesystem, so readers see either the old or new file,
  // never a truncated one.
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data, "utf8");
  fs.renameSync(tmp, f);
}

export function genId(prefix = ""): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

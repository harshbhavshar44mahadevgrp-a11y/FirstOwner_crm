import fs from "fs";
import path from "path";
import os from "os";

const PRIMARY_DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "first_owner_crm_data");

// In-memory fallback cache for Vercel serverless execution
const MEMORY_CACHE: Record<string, any[]> = {};

function getDir(): string {
  try {
    if (!fs.existsSync(PRIMARY_DATA_DIR)) {
      fs.mkdirSync(PRIMARY_DATA_DIR, { recursive: true });
    }
    const testFile = path.join(PRIMARY_DATA_DIR, `.write_test_${Date.now()}`);
    fs.writeFileSync(testFile, "1");
    fs.unlinkSync(testFile);
    return PRIMARY_DATA_DIR;
  } catch {
    try {
      if (!fs.existsSync(TMP_DATA_DIR)) {
        fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
      }
      return TMP_DATA_DIR;
    } catch {
      return PRIMARY_DATA_DIR;
    }
  }
}

const ALLOWED = new Set([
  "members", "proofs", "bookings", "inquiries", "blogposts", "pages", "seo",
  "cms_packages", "cms_offers", "cms_reviews", "cms_team", "cms_gallery", "cms_videos",
  "cms_category", "cms_season", "cms_location", "cms_branch", "cms_job", "cms_banner",
  "cms_terms", "cms_faq", "cms_safety", "cms_stats", "cms_customers",
  "settings", "whatsapp_config", "voice_config", "destinations",
  "team_profiles",
  "paid_bookings", "booking_persons", "payment_events",
  "crm_leads", "crm_customers", "crm_staff", "crm_users",
  "crm_approvals", "crm_vendors", "crm_payments", "crm_receipts", "crm_banking",
  "crm_expenses", "crm_quotations", "crm_invoices", "crm_special_groups",
  "crm_activity_log", "crm_notifications",
  "crm_staff_reports", "crm_attendance",
  "crm_daily_updates",
  "crm_daily_tasks",
  "crm_staff_leaves", "crm_staff_advances", "crm_incentives",
  "crm_meta_account",
  "crm_media",
  "crm_special_submissions",
  "crm_reports",
  "crm_owners",
  "crm_expense_categories", "crm_master_data", "crm_company_profile",
  "crm_customer_registrations",
  "crm_sms_logs", "crm_sms_settings",
  "crm_system_health",
  "crm_chat_messages", "crm_link_events",
  "crm_parties", "crm_ledger_heads", "crm_income_categories",
  "crm_refunds", "crm_claims", "crm_subscriptions",
  "crm_credit_notes",
  "crm_marketing_spend",
  "crm_wa_templates",
  "crm_feedback",
  "crm_waitlist",
  "crm_targets",
  "crm_brochures",
  "crm_trash",
  "crm_login_history",
  "crm_allowed_office_ips",
  "crm_office_network",
]);

function fileFor(col: string) {
  const dir = getDir();
  return path.join(dir, `${col}.json`);
}

function bakFor(col: string) {
  const dir = getDir();
  return path.join(dir, `${col}.bak.json`);
}

function parseRows(raw: string): any[] | null {
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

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
  if (MEMORY_CACHE[col] && Array.isArray(MEMORY_CACHE[col])) {
    return MEMORY_CACHE[col] as T[];
  }
  const f = fileFor(col);
  let rows = readFile(f);
  if (!rows) {
    const bak = readFile(bakFor(col));
    if (bak && bak.length) rows = bak;
  }
  if (!rows) {
    // Try reading primary data directory if fileFor returned /tmp
    const altFile = path.join(PRIMARY_DATA_DIR, `${col}.json`);
    rows = readFile(altFile);
  }
  const result = rows || [];
  MEMORY_CACHE[col] = result;
  return result as T[];
}

export function writeAll(col: string, rows: any[]): void {
  MEMORY_CACHE[col] = rows;
  try {
    const dir = getDir();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const f = fileFor(col);
    const data = JSON.stringify(rows, null, 2);
    try {
      const cur = readFile(f);
      if (cur && cur.length) fs.copyFileSync(f, bakFor(col));
    } catch {}
    const tmp = `${f}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, data, "utf8");
    fs.renameSync(tmp, f);
  } catch {
    // Fail silently in serverless environments — MEMORY_CACHE already holds the updated state
  }
}

export function genId(prefix = ""): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

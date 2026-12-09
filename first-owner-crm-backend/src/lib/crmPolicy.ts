// ─────────────────────────────────────────────────────────────────────────────
// crmPolicy.ts — who may read / write what, per collection (SERVER ONLY)
//
// The screens hide buttons by role; THIS is the rule the server enforces.
//   super-admin : everything
//   admin       : everything except the super-admin-only collections
//   employee    : their own rows in the staff/sales collections, read-only on
//                 shared masters, nothing in finance or settings
// ─────────────────────────────────────────────────────────────────────────────
import type { Actor } from "./crmAuth";
import type { CrmCollection } from "./crmStore";
import { rowBelongsTo, norm } from "./people";

export type Verdict = { ok: true; data?: any } | { ok: false; error: string; status?: number };
const deny = (error = "You don't have permission to do that.", status = 403): Verdict => ({ ok: false, error, status });
const allow = (data?: any): Verdict => ({ ok: true, data });

/* Collections only the super admin may change. */
const SUPER_WRITE = new Set<CrmCollection>([
  "users", "targets", "work_sessions", "system_health", "company_profile", "sms_settings",
  "owners", "owner_vouchers", "master_data",
]);
/* Collections only admins may READ at all (employee never sees other people's money/settings). */
const ADMIN_READ = new Set<CrmCollection>([
  "payments", "receipts", "banking", "expenses", "vendors", "approvals", "reports", "owners",
  "expense_categories", "sms_logs", "sms_settings", "system_health", "parties",
  "ledger_heads", "income_categories", "refunds", "claims", "subscriptions", "credit_notes",
  "marketing_spend", "meta_campaigns", "meta_spend", "owner_vouchers", "whatsapp_journeys",
  "whatsapp_chats", "whatsapp_rules", "activity_log", "customer_registrations",
  // The organisation's client base and public-form data are not for employees.
  "customers", "special_submissions", "link_events", "feedback", "waitlist",
]);
/* Employee gets ONLY their own row from the people lists (no colleague names, roles or contacts). */
const SELF_ONLY = new Set<CrmCollection>(["users", "staff"]);
/* Employee sees only their OWN rows here. */
const OWN_READ = new Set<CrmCollection>([
  "attendance", "salary_cuts", "staff_leaves", "staff_advances", "incentives", "daily_updates",
  "daily_tasks", "staff_reports", "work_sessions", "targets", "bde_leads", "leads", "chat_messages", "notifications",
  "invoices", "quotations", "brochures", "lead_imports",
]);
/* Employee may CREATE rows here (forced to be their own). */
const OWN_CREATE = new Set<CrmCollection>([
  "bde_leads", "leads", "daily_updates", "staff_reports", "staff_leaves", "staff_advances",
  "brochures", "link_events", "special_submissions", "invoices", "quotations", "chat_messages", "activity_log", "feedback", "waitlist", "lead_imports",
]);
/* Employee may UPDATE their own rows here. */
const OWN_UPDATE = new Set<CrmCollection>([
  "bde_leads", "leads", "daily_updates", "daily_tasks", "staff_leaves", "staff_advances",
  "brochures", "invoices", "quotations", "notifications", "chat_messages", "staff_reports", "lead_imports",
]);
/* Employee may DELETE their own rows here. */
const OWN_DELETE = new Set<CrmCollection>(["bde_leads", "leads", "brochures", "staff_leaves", "staff_advances", "lead_imports"]);

/* Fields an employee can never set on their own rows. */
const LOCKED: Partial<Record<CrmCollection, string[]>> = {
  daily_tasks: ["points", "review", "reviewNote", "reviewedBy", "reviewedAt", "dueTime", "date", "assignedTo", "assignedToId", "assignedBy", "title", "details", "taskType", "priority", "estHours"],
  staff_leaves: ["status", "emp", "approvedBy", "approvedAt", "leaveId"],
  staff_advances: ["status", "emp", "approvedBy", "approvedAt", "month"],
  daily_updates: ["emp", "empId", "review", "reviewNote", "reviewedBy", "late", "submittedAt", "submittedTime", "date"],
  bde_leads: ["bdeId", "bdeName"],
  lead_imports: ["bdeId", "bdeName", "expiresAt"],
  leads: ["leadBy", "assignedTo", "assignedAt"],
  notifications: ["forUser", "forRole", "title", "desc", "kind", "dateKey"],
};
/* Money/identity fields hidden from employees on shared masters. */
const STAFF_PRIVATE = ["salary", "salaryCut", "netSalary", "cutReason", "cutMonth", "mobile", "email", "personalEmail", "alertEmailTo", "pwd"];

const isAdmin = (a: Actor) => a.role === "admin" || a.role === "super-admin";
const isSuper = (a: Actor) => a.role === "super-admin";
const mine = (a: Actor, row: any) => rowBelongsTo(row, { id: a.id, name: a.name, username: a.username });

/** Notification visibility mirrors the Topbar filter. */
const notifFor = (a: Actor, n: any) => {
  const u = norm(n?.forUser), r = norm(n?.forRole);
  if (u) return u === norm(a.name) || u === norm(a.username);
  if (r === "admin") return isAdmin(a);
  if (r) return r === a.role;
  return true;
};

/** Rows this actor may see. */
export function readFilter(a: Actor, col: CrmCollection, rows: any[]): any[] {
  if (col === "notifications") return rows.filter((n) => isSuper(a) || notifFor(a, n));
  if (isAdmin(a)) return rows;
  if (ADMIN_READ.has(col)) return [];
  if (SELF_ONLY.has(col)) return rows.filter((r) => String(r.id) === a.id || mine(a, r));
  if (OWN_READ.has(col)) return rows.filter((r) => mine(a, r));
  return rows;
}

/** Strip what the actor must not see. */
export function sanitize(a: Actor, col: CrmCollection, row: any): any {
  if (!row || typeof row !== "object") return row;
  if (col === "users") {
    const { pwd: _p, ...rest } = row;
    if (isAdmin(a) || String(row.id) === a.id) return rest;
    const out: any = {};
    for (const k of ["id", "name", "username", "role", "status", "photo", "exEmployee", "createdAt"]) if (k in rest) out[k] = rest[k];
    return out;
  }
  if (col === "staff" && !isAdmin(a) && !mine(a, row)) {
    const out = { ...row };
    for (const k of STAFF_PRIVATE) delete out[k];
    return out;
  }
  return row;
}

/** May this actor read the collection at all? */
export function canRead(a: Actor, col: CrmCollection): Verdict {
  if (isAdmin(a)) return allow();
  if (ADMIN_READ.has(col)) return deny();
  return allow();
}

const stripLocked = (col: CrmCollection, data: any) => {
  const out = { ...data };
  for (const k of LOCKED[col] || []) delete out[k];
  delete out.pwd;
  return out;
};
/** An employee trying to CHANGE a protected field gets a clear "no", not a silent drop. */
const lockedChange = (col: CrmCollection, existing: any, patch: any): string | null => {
  for (const k of LOCKED[col] || []) {
    if (patch?.[k] === undefined) continue;
    if (String(patch[k]) !== String(existing?.[k] ?? "")) return k;
  }
  return null;
};

export function canCreate(a: Actor, col: CrmCollection, data: any): Verdict {
  if (col === "users") return deny("Users are managed from User Management.");
  if (isSuper(a)) return allow(data);
  if (isAdmin(a)) return SUPER_WRITE.has(col) ? deny("Only the super admin can change this.") : allow(data);
  if (!OWN_CREATE.has(col)) return deny();
  const d = stripLocked(col, data);
  // Force ownership onto the row.
  if (col === "bde_leads" || col === "lead_imports") { d.bdeId = a.id; d.bdeName = a.name; }
  if (col === "leads") { d.leadBy = a.name; d.assignedTo = a.name; }
  if (["daily_updates", "staff_reports", "staff_leaves", "staff_advances"].includes(col)) { d.emp = a.name; if (col === "daily_updates") d.empId = a.id; }
  if (col === "staff_leaves" || col === "staff_advances") d.status = "Pending";
  if (col === "chat_messages") d.from = a.name;
  if (!d.createdBy) d.createdBy = a.name;
  return allow(d);
}

export function canUpdate(a: Actor, col: CrmCollection, existing: any, patch: any): Verdict {
  if (col === "users") return deny("Users are managed from User Management.");
  if (isSuper(a)) return allow(patch);
  if (isAdmin(a)) return SUPER_WRITE.has(col) ? deny("Only the super admin can change this.") : allow(patch);
  if (!OWN_UPDATE.has(col) || !mine(a, existing)) return deny();
  if ((col === "staff_leaves" || col === "staff_advances") && norm(existing.status) !== "pending") return deny("This request has already been processed.");
  const locked = lockedChange(col, existing, patch);
  if (locked) return deny(locked === "status" ? "Only an admin can approve or reject this." : `Only your admin can change "${locked}".`);
  if (col === "daily_tasks") {
    const status = String(patch?.status ?? existing.status);
    if (!["Pending", "In Progress", "Submitted"].includes(status)) return deny("Only your admin can approve or send back a task.");
    if (norm(existing.status) === "approved") return deny("This task is already approved.");
  }
  return allow(stripLocked(col, patch));
}

export function canDelete(a: Actor, col: CrmCollection, existing: any): Verdict {
  if (col === "users") return deny("Users are managed from User Management.");
  if (isSuper(a)) return allow();
  if (isAdmin(a)) return SUPER_WRITE.has(col) ? deny("Only the super admin can change this.") : allow();
  if (!OWN_DELETE.has(col) || !mine(a, existing)) return deny();
  if ((col === "staff_leaves" || col === "staff_advances") && norm(existing.status) !== "pending") return deny("This request has already been processed.");
  return allow();
}

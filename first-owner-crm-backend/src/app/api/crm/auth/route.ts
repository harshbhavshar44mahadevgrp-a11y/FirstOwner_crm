import { NextRequest, NextResponse } from "next/server";
import { readAll, readAllAsync, writeAllAsync, genId, cloudEnabled } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * CRM login + user management — server-side, so a user's ROLE can never be
 * changed from the browser.
 *
 *   POST { op:"login",  username, password }  → { user, session } (no password back)
 *   POST { op:"verifyOtp" | "logout" | "changePassword" | "forgotPassword" | "resetPassword" }
 *   GET                                        → list users (no passwords)
 *   POST { op:"create"|"update"|"delete", … }  → user management (super admin;
 *                                                 admins may edit employees' details)
 *
 * Passwords are stored salted + hashed (scrypt). A legacy plain-text password
 * is re-hashed the first time it is used.
 */
type CrmUser = {
  id: string;
  name: string;
  username: string;
  role: "super-admin" | "admin" | "employee";
  status: "Active" | "Inactive";
  mobile?: string;
  email?: string;
  personalEmail?: string;
  alertEmailTo?: "company" | "personal";
  exEmployee?: boolean;
  exitedOn?: string;
  photo?: string;
  salary?: number;
  pwd?: string;        // "<salt>:<hash>"
  createdAt: string;
};

const COL = "crm_users";
const ROLES = ["super-admin", "admin", "employee"] as const;
const MIN_PASSWORD = 8;

// Starter accounts for a brand-new install. They are only ever written when the
// user store is empty AND seeding is allowed (local file mode, or
// CRM_ALLOW_SEED=true) — never because the cloud happened to be unreadable.
const DEFAULT_USERS = [
  { id: "user_super_harsh", name: "Harsh Bhavshar", username: "Harsh", password: "Harsh@1234", role: "super-admin", status: "Active", mobile: "9825011223", email: "admin@firstowner.com" },
  { id: "user_super_harsh004", name: "Harsh Bhavshar", username: "harsh004", password: "harsh96621063399875292650", role: "super-admin", status: "Active", mobile: "9602106339", email: "harshbhavshar44@gmail.com" },
  { id: "user_admin_charmi", name: "Charmi Joshi", username: "admin", password: "admin@123", role: "admin", status: "Active", mobile: "9737661584", email: "charmi@firstowner.com" },
  { id: "user_ms33nxhfs3tvw7", name: "Kirtan Vekariya", username: "Kirtan18", password: "admin@123", role: "admin", status: "Active", mobile: "6356 363 199", email: "kirtan@firstowner.com" },
  { id: "user_emp_dipika", name: "borana dipika", username: "dipika", password: "emp@123", role: "employee", status: "Active", mobile: "8511917193", email: "dipika@firstowner.com" },
  { id: "user_emp_kanishka", name: "kanishka rathod", username: "kanishka", password: "emp@123", role: "employee", status: "Active", mobile: "9104647475", email: "kanishka@firstowner.com" },
  { id: "user_emp_ravi", name: "Ravi patel", username: "ravi", password: "emp@123", role: "employee", status: "Active", mobile: "8290536545", email: "ravi@firstowner.com" },
  { id: "user_ms33otclquny5q", name: "riddhi", username: "riddhi", password: "emp@123", role: "employee", status: "Active", mobile: "9879536747", email: "riddhisorathiya26@gmail.com" }
];
const seedAllowed = () => !cloudEnabled() || String(process.env.CRM_ALLOW_SEED || "").toLowerCase() === "true";

import { makePwd, verifyPwd } from "@/lib/password";
import { createSession, revokeSession, revokeAllForUser, tokenFromRequest } from "@/lib/sessions";
import { deleteAllForUser as deleteAllPasskeysForUser } from "@/lib/passkeys";
import { otpEnabled, startOtp, verifyOtp, maskMobile } from "@/lib/otp";
import { resetEnabled, startReset, verifyReset, resetEmail, maskEmail } from "@/lib/passwordReset";
import { actorFromRequest, withCors, crmOptions, type Actor } from "@/lib/crmAuth";
import { renamePerson, norm } from "@/lib/people";
import { getClientIp } from "@/lib/clientIp";

// Never send password material to the client.
const safe = (u: CrmUser) => {
  const { pwd: _p, ...rest } = u;
  return rest;
};
// What a non-admin may see about other users.
const PUBLIC_FIELDS = ["id", "name", "username", "role", "status", "photo", "exEmployee", "createdAt"];
const forViewer = (a: Actor, u: CrmUser) => {
  const s = safe(u) as any;
  if (a.role !== "employee" || String(u.id) === a.id) return s;
  const out: any = {};
  for (const k of PUBLIC_FIELDS) if (k in s) out[k] = s[k];
  return out;
};

const isSuper = (a: Actor | null) => !!a && a.role === "super-admin";
const isAdmin = (a: Actor | null) => !!a && (a.role === "admin" || a.role === "super-admin");
const loginBlocked = (u: CrmUser) => u.status !== "Active" || u.exEmployee === true;
const validPassword = (p: string) => typeof p === "string" && p.length >= MIN_PASSWORD;

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

async function recordLogin(req: NextRequest, u: CrmUser, how: string, ip: string) {
  try {
    const hist = readAll<any>("crm_login_history");
    const next = [{
      id: genId("login_"), userId: u.id, username: u.username, name: u.name,
      at: new Date().toISOString(), ip, ua: (req.headers.get("user-agent") || "").slice(0, 200), how,
    }, ...hist];
    await writeAllAsync("crm_login_history", next.slice(0, 500), hist);
  } catch {}
}

/** Keep the staff card in step with the login account (name / contact / salary / status). */
async function syncStaffRow(u: CrmUser, prev?: CrmUser) {
  try {
    const rows = await readAllAsync<any>("crm_staff");
    const matches = rows.filter((s) => String(s.id) === String(u.id)
      || (s.username && norm(s.username) === norm(prev?.username || u.username))
      || (prev?.name && norm(s.name) === norm(prev.name)));
    if (!matches.length) return;
    const patch: any = { name: u.name, username: u.username, mobile: u.mobile || "", email: u.email || "", status: u.status, updatedAt: new Date().toISOString() };
    if (u.salary !== undefined) patch.salary = u.salary;
    if (u.exEmployee !== undefined) { patch.exEmployee = u.exEmployee; patch.exitedOn = u.exitedOn || ""; }
    await writeAllAsync("crm_staff", rows.map((s) => (matches.includes(s) ? { ...s, ...patch } : s)));
  } catch (e) { console.error("auth: staff sync fail", e); }
}

export async function GET(req: NextRequest) {
  const actor = await actorFromRequest(req);
  if (!actor) return withCors(req, bad("Please log in again.", 401));
  const users = await readAllAsync<CrmUser>(COL);
  // Employees get only themselves — colleague names, roles and contacts stay on the server.
  const visible = actor.role === "employee" ? users.filter((u) => String(u.id) === actor.id) : users;
  return withCors(req, NextResponse.json({ ok: true, users: visible.map((u) => forViewer(actor, u)) }));
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const op = String(b?.op || "");
    let users = await readAllAsync<CrmUser>(COL);

    /* ── public ops ──────────────────────────────────────────────────────── */
    if (op === "login") {
      if (!users.length && seedAllowed()) users = await seedUsers(DEFAULT_USERS);
      const username = String(b?.username || "").trim().toLowerCase();
      const password = String(b?.password || "");
      const i = users.findIndex((x) => x.username.trim().toLowerCase() === username);
      const u = users[i];
      if (!u || !verifyPwd(password, u.pwd)) return withCors(req, bad("Galat username ya password.", 401));
      if (loginBlocked(u)) return withCors(req, bad("This account is inactive. Please contact Admin.", 403));
      // A legacy plain-text password is hashed the first time it is used.
      if (u.pwd === password) {
        users[i] = { ...u, pwd: makePwd(password) };
        await writeAllAsync(COL, users);
      }
      const ip = getClientIp(req);
      await recordLogin(req, u, "password", ip);

      // Second lock: a code to the registered mobile. No session before it is verified.
      const challenge = await startOtp(u);
      if (challenge) {
        return withCors(req, NextResponse.json({ ok: true, needsOtp: true, challengeId: challenge.challengeId, masked: challenge.masked }));
      }
      const session = await createSession(u, { how: "password", ua: req.headers.get("user-agent") || "", ip });
      return withCors(req, NextResponse.json({
        ok: true, user: safe(u), session: session.token, expiresAt: session.expiresAt,
        otpSkipped: otpEnabled() && !maskMobile(u.mobile) ? "no-mobile" : undefined,
      }));
    }

    if (op === "verifyOtp") {
      const check = await verifyOtp(String(b?.challengeId || ""), String(b?.code || ""));
      if (!check.ok) return withCors(req, bad(check.error, 401));
      const u = users.find((x) => x.id === check.userId);
      if (!u) return withCors(req, bad("User not found.", 404));
      if (loginBlocked(u)) return withCors(req, bad("This account is inactive. Please contact Admin.", 403));
      const ip = getClientIp(req);
      await recordLogin(req, u, "password+otp", ip);
      const session = await createSession(u, { how: "password", ua: req.headers.get("user-agent") || "", ip });
      return withCors(req, NextResponse.json({ ok: true, user: safe(u), session: session.token, expiresAt: session.expiresAt }));
    }

    if (op === "logout") {
      await revokeSession(tokenFromRequest(req));
      return withCors(req, NextResponse.json({ ok: true }));
    }

    /* Super admin's Forgot Password — same answer whether or not the username exists. */
    if (op === "forgotPassword") {
      if (!resetEnabled()) return withCors(req, bad("Password reset is not configured — RESEND_API_KEY must be set.", 503));
      const username = String(b?.username || "").trim().toLowerCase();
      const u = users.find((x) => x.username.trim().toLowerCase() === username && x.role === "super-admin" && !loginBlocked(x));
      const masked = maskEmail(resetEmail());
      if (!u) return withCors(req, NextResponse.json({ ok: true, sent: true, masked }));
      try {
        const started = await startReset(u);
        return withCors(req, NextResponse.json({ ok: true, sent: true, ...started }));
      } catch (e: any) {
        console.error("forgotPassword fail", e);
        return withCors(req, bad("Could not send the code. Please try again later.", 502));
      }
    }

    if (op === "resetPassword") {
      const newPwd = String(b?.newPassword || "");
      if (!validPassword(newPwd)) return withCors(req, bad(`New password must be at least ${MIN_PASSWORD} characters.`));
      const checked = await verifyReset(String(b?.challengeId || ""), String(b?.code || ""));
      if (!checked.ok) return withCors(req, bad(checked.error, 401));
      const i = users.findIndex((x) => String(x.id) === checked.userId);
      if (i === -1 || users[i].role !== "super-admin") return withCors(req, bad("not found", 404));
      users[i] = { ...users[i], pwd: makePwd(newPwd) };
      await writeAllAsync(COL, users);
      await revokeAllForUser(users[i].id);
      return withCors(req, NextResponse.json({ ok: true, username: users[i].username }));
    }

    /* ── everything below needs a login ──────────────────────────────────── */
    const actor = await actorFromRequest(req);
    if (!actor) return withCors(req, bad("Please log in again.", 401));

    // Own password change — the current password is verified, other devices are logged out.
    if (op === "changePassword") {
      const id = String(b?.id || actor.id);
      if (actor.id && id !== actor.id) return withCors(req, bad("You can only change your own password.", 403));
      const newPwd = String(b?.newPassword || "");
      if (!validPassword(newPwd)) return withCors(req, bad(`New password must be at least ${MIN_PASSWORD} characters.`));
      const i = users.findIndex((x) => String(x.id) === id);
      if (i === -1) return withCors(req, bad("not found", 404));
      if (!verifyPwd(String(b?.oldPassword || ""), users[i].pwd)) return withCors(req, bad("Current password is incorrect.", 401));
      users[i] = { ...users[i], pwd: makePwd(newPwd) };
      await writeAllAsync(COL, users);
      await revokeAllForUser(id);
      const fresh = await createSession(users[i], { how: "password", ua: req.headers.get("user-agent") || "" });
      return withCors(req, NextResponse.json({ ok: true, session: fresh.token, expiresAt: fresh.expiresAt }));
    }

    // Login history: the super admin sees everyone, others only themselves.
    if (op === "loginHistory") {
      const want = isSuper(actor) ? String(b?.userId || "") : actor.id;
      let hist = readAll<any>("crm_login_history");
      if (want) hist = hist.filter((h) => String(h.userId) === want);
      return withCors(req, NextResponse.json({ ok: true, history: hist.slice(0, 50) }));
    }

    if (op === "seed") {
      if (!isSuper(actor)) return withCors(req, bad("Only the super admin can seed users.", 403));
      if (users.length) return withCors(req, NextResponse.json({ ok: true, seeded: false, users: users.map(safe) }));
      if (!seedAllowed()) return withCors(req, bad("Seeding is disabled on this deployment (set CRM_ALLOW_SEED=true).", 403));
      const incoming = Array.isArray(b?.users) && b.users.length ? b.users : DEFAULT_USERS;
      const rows = await seedUsers(incoming);
      return withCors(req, NextResponse.json({ ok: true, seeded: true, users: rows.map(safe) }));
    }

    if (op === "create") {
      if (!isSuper(actor)) return withCors(req, bad("Only the super admin can create users.", 403));
      const d = b?.user || {};
      const name = String(d.name || "").trim(), username = String(d.username || "").trim();
      if (!username || !name) return withCors(req, bad("Name and username are required."));
      if (users.some((x) => x.username.toLowerCase() === username.toLowerCase())) return withCors(req, bad("This username already exists."));
      const password = String(d.password || "");
      if (!validPassword(password)) return withCors(req, bad(`Password must be at least ${MIN_PASSWORD} characters.`));
      const role = (ROLES as readonly string[]).includes(d.role) ? d.role : "employee";
      const salary = d.salary === undefined || d.salary === "" ? undefined : Number(d.salary);
      if (salary !== undefined && (!Number.isFinite(salary) || salary < 0)) return withCors(req, bad("Salary must be a positive number."));
      const row: CrmUser = {
        id: genId("user_"), name, username, role,
        status: d.status === "Inactive" ? "Inactive" : "Active",
        mobile: String(d.mobile || ""), email: String(d.email || ""),
        personalEmail: String(d.personalEmail || "").trim(),
        alertEmailTo: d.alertEmailTo === "personal" ? "personal" : "company",
        photo: String(d.photo || ""), ...(salary !== undefined ? { salary } : {}),
        pwd: makePwd(password), createdAt: new Date().toISOString(),
      };
      await writeAllAsync(COL, [row, ...users]);
      return withCors(req, NextResponse.json({ ok: true, user: safe(row) }));
    }

    if (op === "update") {
      if (!isAdmin(actor)) return withCors(req, bad("Admins only.", 403));
      const id = String(b?.id || b?.user?.id || "").trim();
      const uname = String(b?.username || b?.user?.username || "").trim().toLowerCase();
      let i = users.findIndex((x) => String(x.id).trim() === id);
      if (i === -1 && uname) i = users.findIndex((x) => x.username.trim().toLowerCase() === uname);
      if (i === -1) return withCors(req, bad("User not found", 404));
      const prev = users[i];
      const d = { ...(b?.user || {}) };
      // A plain admin may only edit employees' details — never roles, status, logins or super admins.
      if (!isSuper(actor)) {
        if (prev.role !== "employee") return withCors(req, bad("Only the super admin can edit admin accounts.", 403));
        for (const k of ["role", "status", "username", "password", "exEmployee", "exitedOn"]) delete d[k];
      }
      const next: any = { ...prev };
      if (d.name !== undefined) { const n = String(d.name).trim(); if (!n) return withCors(req, bad("Name cannot be empty.")); next.name = n; }
      if (d.username !== undefined) {
        const u2 = String(d.username).trim();
        if (!u2) return withCors(req, bad("Username cannot be empty."));
        if (users.some((x, j) => j !== i && x.username.toLowerCase() === u2.toLowerCase())) return withCors(req, bad("This username already exists."));
        next.username = u2;
      }
      if (d.role !== undefined) {
        if (!(ROLES as readonly string[]).includes(d.role)) return withCors(req, bad("Unknown role."));
        if (String(prev.id) === actor.id && d.role !== "super-admin") return withCors(req, bad("You cannot remove your own super admin role."));
        next.role = d.role;
      }
      if (d.status !== undefined) {
        if (String(prev.id) === actor.id && d.status === "Inactive") return withCors(req, bad("You cannot deactivate yourself."));
        next.status = d.status === "Inactive" ? "Inactive" : "Active";
      }
      if (d.mobile !== undefined) next.mobile = String(d.mobile || "");
      if (d.email !== undefined) next.email = String(d.email || "");
      if (d.personalEmail !== undefined) next.personalEmail = String(d.personalEmail || "").trim();
      if (d.alertEmailTo !== undefined) next.alertEmailTo = d.alertEmailTo === "personal" ? "personal" : "company";
      if (d.exEmployee !== undefined) next.exEmployee = d.exEmployee === true;
      if (d.exitedOn !== undefined) next.exitedOn = String(d.exitedOn || "");
      if (d.photo !== undefined) next.photo = String(d.photo || "");
      for (const k of ["salary", "salaryCut", "netSalary"] as const) {
        if (d[k] === undefined) continue;
        const n = d[k] === "" || d[k] === null ? undefined : Number(d[k]);
        if (n !== undefined && (!Number.isFinite(n) || n < 0)) return withCors(req, bad(`${k} must be a positive number.`));
        if (n === undefined) delete next[k]; else next[k] = n;
      }
      if (d.cutReason !== undefined) next.cutReason = String(d.cutReason);
      if (d.password) {
        if (!validPassword(String(d.password))) return withCors(req, bad(`Password must be at least ${MIN_PASSWORD} characters.`));
        next.pwd = makePwd(String(d.password));
      }
      users[i] = next;
      await writeAllAsync(COL, users);

      // Side effects: log out a deactivated / ex / re-passworded user; carry a
      // new name into every name-keyed record; keep the staff card in step.
      const deactivated = (next.status === "Inactive" && prev.status !== "Inactive") || (next.exEmployee && !prev.exEmployee);
      if (deactivated || d.password) { try { await revokeAllForUser(String(next.id)); } catch {} }
      if (norm(prev.name) !== norm(next.name)) { try { await renamePerson(prev.name, next.name); } catch (e) { console.error("rename fail", e); } }
      await syncStaffRow(next, prev);
      return withCors(req, NextResponse.json({ ok: true, user: safe(next) }));
    }

    if (op === "delete") {
      if (!isSuper(actor)) return withCors(req, bad("Only the super admin can delete users.", 403));
      const id = String(b?.id || "").trim();
      const uname = String(b?.username || "").trim().toLowerCase();
      if (id && id === actor.id) return withCors(req, bad("You cannot delete yourself."));
      const next = users.filter((x) => !((id && String(x.id).trim() === id) || (uname && String(x.username).trim().toLowerCase() === uname)));
      if (next.length === users.length) return withCors(req, bad("User not found", 404));
      await writeAllAsync(COL, next, users);
      const gone = users.filter((x) => !next.some((y) => String(y.id) === String(x.id)));
      for (const g of gone) {
        try { await revokeAllForUser(String(g.id)); } catch {}
        try { await deleteAllPasskeysForUser(String(g.id)); } catch {}
        // The staff card goes too (to the Recycle Bin), so the person leaves Employee List and payroll.
        try {
          const { deleteRow } = await import("@/lib/crmStore");
          const staff = await readAllAsync<any>("crm_staff");
          // Match by name only when no other login keeps that name — otherwise
          // deleting a duplicate login would remove the real person's card.
          const nameFree = !next.some((y) => norm(y.name) === norm(g.name));
          for (const s of staff.filter((r) => String(r.id) === String(g.id) || (r.username && norm(r.username) === norm(g.username)) || (nameFree && !r.username && norm(r.name) === norm(g.name)))) {
            await deleteRow("staff", String(s.id), actor.name || actor.username);
          }
        } catch (e) { console.error("auth: staff delete fail", e); }
      }
      return withCors(req, NextResponse.json({ ok: true }));
    }

    return withCors(req, bad("bad request"));
  } catch (err: any) {
    return withCors(req, bad(err?.message || "server error", 500));
  }
}

async function seedUsers(incoming: any[]): Promise<CrmUser[]> {
  const rows: CrmUser[] = incoming.map((u: any, i: number) => ({
    id: String(u.id ?? genId("user_")),
    name: String(u.name || "User"),
    username: String(u.username || `user${i}`),
    role: (ROLES as readonly string[]).includes(u.role) ? u.role : "employee",
    status: u.status === "Inactive" ? "Inactive" : "Active",
    mobile: u.mobile || "",
    email: u.email || "",
    pwd: makePwd(String(u.password || "changeme")),
    createdAt: new Date(Date.now() - i * 1000).toISOString(),
  }));
  await writeAllAsync(COL, rows);
  return rows;
}

import { NextRequest, NextResponse } from "next/server";
import { readAll, readAllAsync, writeAll, genId } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * CRM login — server-side, so a user's ROLE can no longer be changed from the
 * browser (which was possible while users lived in localStorage).
 *
 *   POST { op:"login",  username, password }  → { user } (no password back)
 *   POST { op:"seed",   users }               → first-run import (once, only if empty)
 *   GET                                        → list users (no passwords)
 *   POST { op:"create"|"update"|"delete", … }  → user management
 *
 * Passwords are stored salted+hashed (scrypt), never in plain text.
 */
type CrmUser = {
  id: string;
  name: string;
  username: string;
  role: "super-admin" | "admin" | "employee";
  status: "Active" | "Inactive";
  mobile?: string;
  email?: string;
  photo?: string;      // /api/crm/media/file?f=<file> — Media Library me pada rehta hai
  pwd?: string;        // "<salt>:<hash>"
  createdAt: string;
};

const COL = "crm_users";

// Starter accounts, created once on first run. These passwords are TEMPORARY —
// the super-admin should change them from User Management after first login.
// They live on the server only, so they never reach the browser bundle.
const DEFAULT_USERS = [
  { id: "user_super_harsh", name: "Harsh Bhavshar", username: "Harsh", password: "Harsh@1234", role: "super-admin", status: "Active", mobile: "9825011223", email: "admin@firstowner.com" },
  { id: "user_admin_charmi", name: "Charmi Joshi", username: "admin", password: "admin@123", role: "admin", status: "Active", mobile: "9737661584", email: "charmi@firstowner.com" },
  { id: "user_ms33nxhfs3tvw7", name: "Kirtan Vekariya", username: "Kirtan18", password: "admin@123", role: "admin", status: "Active", mobile: "6356 363 199", email: "kirtan@firstowner.com" },
  { id: "user_emp_dipika", name: "borana dipika", username: "dipika", password: "emp@123", role: "employee", status: "Active", mobile: "8511917193", email: "dipika@firstowner.com" },
  { id: "user_emp_kanishka", name: "kanishka rathod", username: "kanishka", password: "emp@123", role: "employee", status: "Active", mobile: "9104647475", email: "kanishka@firstowner.com" },
  { id: "user_emp_ravi", name: "Ravi patel", username: "ravi", password: "emp@123", role: "employee", status: "Active", mobile: "8290536545", email: "ravi@firstowner.com" },
  { id: "user_ms33otclquny5q", name: "riddhi", username: "riddhi", password: "emp@123", role: "employee", status: "Active", mobile: "9879536747", email: "riddhisorathiya26@gmail.com" }
];

// Hash / verify ab src/lib/password.ts me hai — passkey route ko bhi chahiye.
import { makePwd, verifyPwd } from "@/lib/password";
import { createSession, revokeSession, revokeAllForUser, tokenFromRequest } from "@/lib/sessions";
import { deleteAllForUser as deleteAllPasskeysForUser } from "@/lib/passkeys";

// Never send password material to the client.
const safe = (u: CrmUser) => {
  const { pwd: _p, ...rest } = u;
  return rest;
};

import { crmAuthed as authed, withCors, crmOptions } from "@/lib/crmAuth";
// [NEW] Office Network Login Restriction — employee sirf office ke network se
// login kar paaye. Poora logic src/lib/officeNetwork.ts me hai.
import { checkOfficeNetwork, deniedMessage } from "@/lib/officeNetwork";

// Browser preflight (sent because of the custom x-crm-key header).
// crmOptions ko req chahiye (CORS origin usi se banta hai). Bina argument call
// hone se ye preflight 500 de raha tha — tsc bhi isi par error de raha tha.
export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function GET(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));
  const users = await readAllAsync<CrmUser>(COL);
  return withCors(req, NextResponse.json({ ok: true, users: users.map(safe) }));
}

export async function POST(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));
  try {
    const b = await req.json();
    const op = String(b?.op || "");
    let users = await readAllAsync<CrmUser>(COL);
    if (!users || !users.length) {
      const rows: CrmUser[] = DEFAULT_USERS.map((u: any, i: number) => ({
        id: String(u.id ?? genId("user_")),
        name: String(u.name || "User"),
        username: String(u.username || `user${i}`),
        role: u.role || "employee",
        status: u.status === "Inactive" ? "Inactive" : "Active",
        mobile: u.mobile || "",
        email: u.email || "",
        pwd: makePwd(String(u.password || "changeme")),
        createdAt: new Date().toISOString(),
      }));
      writeAll(COL, rows);
      users = rows;
    }

    if (op === "login") {
      const username = String(b?.username || "").trim().toLowerCase();
      const password = String(b?.password || "");
      let u = users.find((x) => x.username.trim().toLowerCase() === username);
      if (!u) {
        const def = DEFAULT_USERS.find((x) => x.username.toLowerCase() === username && x.password === password);
        if (def) {
          u = {
            id: def.id,
            name: def.name,
            username: def.username,
            role: def.role as any,
            status: def.status as any,
            mobile: def.mobile,
            email: def.email,
            pwd: makePwd(def.password),
            createdAt: new Date().toISOString(),
          };
        }
      }
      if (!u || !verifyPwd(password, u.pwd)) return withCors(req, bad("Galat username ya password.", 401));
      if (u.status !== "Active") return withCors(req, bad("Ye account inactive hai. Admin se baat karo.", 403));

      // ── [NEW] OFFICE NETWORK VERIFICATION ────────────────────────────────
      // Password sahi hone ke BAAD, session banne se PEHLE. Sirf restricted
      // roles (default: employee) pe lagta hai — admin/super-admin exempt hain.
      // Feature OFF ho ya koi office IP set na ho to verdict hamesha ok=true,
      // isliye purana login flow waisa ka waisa chalta hai.
      const net = await checkOfficeNetwork(req, u.role);
      if (!net.ok) {
        // Blocked attempt bhi history me — kis IP se koshish hui, ye pata rahe.
        try {
          const hist = readAll<any>("crm_login_history");
          hist.unshift({
            id: genId("login_"),
            userId: u.id,
            username: u.username,
            name: u.name,
            at: new Date().toISOString(),
            ip: net.ip,
            ua: (req.headers.get("user-agent") || "").slice(0, 200),
            blocked: "office-network",
            netReason: net.reason,       // "no-match" — kis IP se koshish hui, upar `ip` me hai
          });
          writeAll("crm_login_history", hist.slice(0, 500));
        } catch {}
        // Message me IP bhi jaata hai — warna employee ko pata hi nahi chalta ki
        // Super Admin ko kya batana hai.
        return withCors(req, bad(deniedMessage(net.ip), 403));
      }

      // Login history — security ke liye (kaun, kab, kis IP se). Last 500 records.
      try {
        const hist = readAll<any>("crm_login_history");
        hist.unshift({
          id: genId("login_"),
          userId: u.id,
          username: u.username,
          name: u.name,
          at: new Date().toISOString(),
          ip: net.ip, // [NEW] office-network check se mila client IP
          ua: (req.headers.get("user-agent") || "").slice(0, 200),
          // Kyun allow hua — "ip-unknown" dikhe to hosting/proxy ki setting
          // theek karni hai (server ko client ka IP mil hi nahi raha).
          netReason: net.reason,
          how: "password",
        });
        writeAll("crm_login_history", hist.slice(0, 500));
      } catch {}

      // [NEW] Server-side session. Ab "kaun logged in hai" server decide karta
      // hai — browser me sirf ye random token rehta hai, role/identity nahi.
      const session = await createSession(u, { how: "password", ua: req.headers.get("user-agent") || "", ip: net.ip });
      return withCors(req, NextResponse.json({
        ok: true,
        user: safe(u),
        session: session.token,
        expiresAt: session.expiresAt,
      }));
    }

    // Logout — sirf isi device ki session khatam.
    if (op === "logout") {
      await revokeSession(tokenFromRequest(req));
      return withCors(req, NextResponse.json({ ok: true }));
    }

    // User apna khud ka password badalta hai — purana password verify hota hai.
    if (op === "changePassword") {
      const id = String(b?.id || "");
      const oldPwd = String(b?.oldPassword || "");
      const newPwd = String(b?.newPassword || "");
      if (newPwd.length < 6) return withCors(req, bad("Naya password kam se kam 6 character ka ho."));
      const i = users.findIndex((x) => String(x.id) === id);
      if (i === -1) return withCors(req, bad("not found", 404));
      if (!verifyPwd(oldPwd, users[i].pwd)) return withCors(req, bad("Purana password galat hai.", 401));
      users[i] = { ...users[i], pwd: makePwd(newPwd) };
      writeAll(COL, users);
      // Password badla to baaki sab device se logout — chori hui session wahin
      // mar jaati hai. Isi device ki nayi session neeche wapas milti hai.
      await revokeAllForUser(id);
      const fresh = await createSession(users[i], {
        how: "password", ua: req.headers.get("user-agent") || "",
      });
      return withCors(req, NextResponse.json({ ok: true, session: fresh.token, expiresAt: fresh.expiresAt }));
    }

    // Login history — apni (userId diya to us user ki), warna sabki (admin view).
    if (op === "loginHistory") {
      const userId = String(b?.userId || "");
      let hist = readAll<any>("crm_login_history");
      if (userId) hist = hist.filter((h) => String(h.userId) === userId);
      return withCors(req, NextResponse.json({ ok: true, history: hist.slice(0, 50) }));
    }

    // First run: create the starter accounts. Passwords live HERE (server side)
    // — never in the CRM's browser bundle — and are hashed before being stored.
    if (op === "seed") {
      if (users.length) return withCors(req, NextResponse.json({ ok: true, seeded: false, users: users.map(safe) }));
      const incoming = Array.isArray(b?.users) && b.users.length ? b.users : DEFAULT_USERS;
      const rows: CrmUser[] = incoming.map((u: any, i: number) => ({
        id: String(u.id ?? genId("user_")),
        name: String(u.name || "User"),
        username: String(u.username || `user${i}`),
        role: u.role || "employee",
        status: u.status === "Inactive" ? "Inactive" : "Active",
        mobile: u.mobile || "",
        email: u.email || "",
        pwd: makePwd(String(u.password || "changeme")),
        createdAt: new Date(Date.now() - i * 1000).toISOString(),
      }));
      writeAll(COL, rows);
      return withCors(req, NextResponse.json({ ok: true, seeded: true, users: rows.map(safe) }));
    }

    if (op === "create") {
      const d = b?.user || {};
      if (!d.username || !d.name) return withCors(req, bad("Name aur username zaroori hai."));
      if (users.some((x) => x.username.toLowerCase() === String(d.username).toLowerCase()))
        return withCors(req, bad("Ye username pehle se hai."));
      const row: CrmUser = {
        id: genId("user_"),
        name: String(d.name),
        username: String(d.username),
        role: d.role || "employee",
        status: d.status === "Inactive" ? "Inactive" : "Active",
        mobile: d.mobile || "",
        email: d.email || "",
        photo: d.photo || "",
        pwd: makePwd(String(d.password || "changeme")),
        createdAt: new Date().toISOString(),
      };
      writeAll(COL, [row, ...users]);
      return withCors(req, NextResponse.json({ ok: true, user: safe(row) }));
    }

    if (op === "update") {
      const id = String(b?.id || b?.user?.id || "").trim();
      const username = String(b?.username || b?.user?.username || "").trim().toLowerCase();
      let i = users.findIndex((x) => String(x.id).trim() === id);
      if (i === -1 && username) {
        i = users.findIndex((x) => x.username.trim().toLowerCase() === username);
      }
      if (i === -1) return withCors(req, bad("User not found", 404));
      const d = b?.user || {};
      const next: any = { ...users[i] };
      if (d.name !== undefined) next.name = String(d.name);
      if (d.username !== undefined) next.username = String(d.username);
      if (d.role !== undefined) next.role = d.role;
      if (d.status !== undefined) next.status = d.status === "Inactive" ? "Inactive" : "Active";
      if (d.mobile !== undefined) next.mobile = d.mobile;
      if (d.email !== undefined) next.email = d.email;
      if (d.photo !== undefined) next.photo = String(d.photo || "");
      if (d.salary !== undefined) next.salary = Number(d.salary);
      if (d.salaryCut !== undefined) next.salaryCut = Number(d.salaryCut);
      if (d.netSalary !== undefined) next.netSalary = Number(d.netSalary);
      if (d.cutReason !== undefined) next.cutReason = String(d.cutReason);
      if (d.password) next.pwd = makePwd(String(d.password));
      users[i] = next;
      writeAll(COL, users);
      return withCors(req, NextResponse.json({ ok: true, user: safe(next) }));
    }

    if (op === "delete") {
      const id = String(b?.id || "").trim();
      const username = String(b?.username || "").trim().toLowerCase();
      const next = users.filter((x) => {
        const matchId = id && String(x.id).trim() === id;
        const matchUser = username && String(x.username).trim().toLowerCase() === username;
        return !matchId && !matchUser;
      });
      if (next.length === users.length) return withCors(req, bad("User not found", 404));
      writeAll(COL, next);
      // Account gaya to uski sessions aur passkeys bhi jaayein — warna delete
      // ke baad bhi wo apne khule browser se kaam karta rehta.
      const gone = users.filter((x) => !next.some((y) => String(y.id) === String(x.id)));
      for (const g of gone) {
        try { await revokeAllForUser(String(g.id)); } catch {}
        try { await deleteAllPasskeysForUser(String(g.id)); } catch {}
      }
      return withCors(req, NextResponse.json({ ok: true }));
    }

    return withCors(req, bad("bad request"));
  } catch (err: any) {
    return withCors(req, bad(err?.message || "server error", 500));
  }
}



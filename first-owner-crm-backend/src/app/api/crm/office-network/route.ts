// ─────────────────────────────────────────────────────────────────────────────
// /api/crm/office-network — OFFICE NETWORK LOGIN RESTRICTION ka API  [NEW]
//
//   GET                                  → { config, entries, myIp, allowedNow }
//   POST { op:"check", role }            → is request ka verdict (login screen)
//   POST { op:"create"|"update"|"delete"|"addCurrent"|"config", actorId, … }
//                                        → sirf SUPER-ADMIN (User Management page)
//
// Ye route sirf naya feature handle karta hai — purane kisi route ko chhua nahi
// gaya. Logic src/lib/officeNetwork.ts me hai.
// ─────────────────────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { readAllAsync } from "@/lib/db";
import { crmAuthed as authed, withCors, crmOptions } from "@/lib/crmAuth";
import {
  addIp, updateIp, deleteIp, listIps, readConfig, writeConfig,
  checkOfficeNetwork, getClientIp, activeRules, envRules,
  isPrivateIp, matchesRule, ENFORCEABLE_ROLES, deniedMessage,
} from "@/lib/officeNetwork";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

// Config badalne ka haq sirf super-admin ko (User Management wahi khol sakta hai).
// Role hamesha SERVER pe verify hota hai — browser ka bheja role nahi maanta.
async function isSuperAdmin(actorId: string): Promise<boolean> {
  if (!actorId) return false;
  const users = await readAllAsync<any>("crm_users");
  const u = users.find((x) => String(x.id) === String(actorId));
  return !!u && u.role === "super-admin" && u.status === "Active";
}

// Whitelist + current IP ka snapshot (admin panel isi se render hota hai).
async function snapshot(req: NextRequest) {
  const ip = getClientIp(req);
  const rules = await activeRules();
  return {
    config: await readConfig(),
    entries: await listIps(),
    envEntries: envRules(),            // .env se aaye rules (UI me read-only)
    myIp: ip,
    myIpIsPrivate: isPrivateIp(ip),
    allowedNow: rules.some((r) => matchesRule(ip, r)),
    ruleCount: rules.length,
    enforceableRoles: ENFORCEABLE_ROLES,
  };
}

export async function GET(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));
  return withCors(req, NextResponse.json({ ok: true, ...(await snapshot(req)) }));
}

export async function POST(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));
  try {
    const b = await req.json();
    const op = String(b?.op || "");

    // ── Public-ish check: login screen / session restore isse poochta hai ────
    // Koi data leak nahi hota — sirf "allowed hai ya nahi" + caller ka apna IP.
    if (op === "check") {
      const v = await checkOfficeNetwork(req, String(b?.role || ""));
      return withCors(req, NextResponse.json({
        ok: true,
        allowed: v.ok,
        enforced: v.enforced,
        ip: v.ip,
        reason: v.reason,
        message: v.ok ? "" : deniedMessage(v.ip),
      }));
    }

    // ── Ab aage sab admin-only ───────────────────────────────────────────────
    const actorId = String(b?.actorId || "");
    if (!(await isSuperAdmin(actorId))) return withCors(req, bad("unauthorized", 403));

    if (op === "create") {
      const row = await addIp(b?.entry || {}, actorId);
      return withCors(req, NextResponse.json({ ok: true, entry: row, ...(await snapshot(req)) }));
    }

    // "Add current IP" — office se khol kar ek click me apna public IP whitelist.
    if (op === "addCurrent") {
      const ip = getClientIp(req);
      if (!ip) return withCors(req, bad("Aapka IP detect nahi ho paya."));
      if (isPrivateIp(ip))
        return withCors(req, bad("Abhi aap local network (LAN) se khol rahe ho — public IP nahi mila. Ye office ke internet se, live site pe karo."));
      const row = await addIp({ label: String(b?.label || "Office (current IP)"), value: ip }, actorId);
      return withCors(req, NextResponse.json({ ok: true, entry: row, ...(await snapshot(req)) }));
    }

    if (op === "update") {
      const row = await updateIp(String(b?.id || ""), b?.entry || {});
      return withCors(req, NextResponse.json({ ok: true, entry: row, ...(await snapshot(req)) }));
    }

    if (op === "delete") {
      if (!(await deleteIp(String(b?.id || "")))) return withCors(req, bad("not found", 404));
      return withCors(req, NextResponse.json({ ok: true, ...(await snapshot(req)) }));
    }

    if (op === "config") {
      await writeConfig(b?.config || {}, actorId);
      // snapshot() config ko dobara disk se padhta hai — wahi client ko jaata hai.
      return withCors(req, NextResponse.json({ ok: true, ...(await snapshot(req)) }));
    }

    return withCors(req, bad("bad request"));
  } catch (e: any) {
    return withCors(req, bad(e?.message || "bad request"));
  }
}

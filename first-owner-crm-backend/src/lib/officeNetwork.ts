// ─────────────────────────────────────────────────────────────────────────────
// officeNetwork.ts — OFFICE NETWORK LOGIN RESTRICTION  (SERVER ONLY)  [NEW]
//
// Employee sirf tab login kar paaye jab wo OFFICE ke network (office Wi-Fi /
// broadband) se juda ho. Browser SSID nahi bata sakta, isliye office ka PUBLIC
// STATIC IP verify hota hai — jo har us device pe same hota hai jo office ke
// internet se juda hai.
//
// Kahan lagta hai:
//   • src/app/api/crm/auth/route.ts   → op:"login" ke andar (password ke baad)
//   • src/app/api/crm/office-network/route.ts → admin config + live check
//
// Kispe lagta hai (IMPORTANT):
//   • employee  → restricted (default)
//   • admin / super-admin → KABHI restricted nahi (lockout se bachne ke liye,
//     ye server-side hard rule hai — UI se bhi badla nahi ja sakta).
//
// Fail-open safety: agar ek bhi Active IP rule set nahi hai, ya feature OFF hai,
// to login pehle jaisa hi chalta hai. Matlab ye file add karne se aaj kuch bhi
// break nahi hota — restriction tabhi live hoti hai jab super-admin office IP
// add karta hai.
//   ⚠️ Never import this from a client component (it reaches node:fs via db.ts).
// ─────────────────────────────────────────────────────────────────────────────
import type { NextRequest } from "next/server";
// readAllAsync/writeAllAsync — sync readAll Supabase se nahi padhta, aur Vercel
// par wahi ek durable jagah hai. Isi wajah se "Add current IP" production me
// chup-chaap bekaar tha: IP Supabase me chala jaata tha par wapas kabhi load
// nahi hota tha, isliye whitelist hamesha purani committed file wali hi rehti.
import { readAllAsync, writeAllAsync, genId } from "./db";

/* ── storage keys (db.ts ke ALLOWED set me registered hain) ───────────────── */
export const OFFICE_IPS_COL = "crm_allowed_office_ips";   // whitelist rows
export const OFFICE_CONFIG_COL = "crm_office_network";    // single config row

/* Exact message jo employee ko dikhega (requirement ke hisaab se, word-to-word) */
export const OFFICE_NETWORK_DENIED_MESSAGE =
  "Login is only allowed when connected to Airtel_FIRST Owner company Wi-Fi network.";

/* Wahi message + jo IP server ne dekha.
 *
 * Bina IP ke ye message ek band darwaza tha: employee office Wi-Fi pe baitha
 * hai, block ho raha hai, aur kisi ko nahi pata kyun. ISP ka public IP apne aap
 * badalta rehta hai (Airtel ka IPv6 prefix bhi), isliye whitelist purani pad
 * jaati hai. IP saath dene se employee wo Super Admin ko bhej deta hai aur
 * User Management → Office Network me ek click me allow ho jaata hai. */
export function deniedMessage(ip?: string): string {
  const clean = String(ip || "").trim();
  return clean
    ? `${OFFICE_NETWORK_DENIED_MESSAGE} (Network ID: ${clean} — ye Super Admin ko bhejo, wo ek click me allow kar denge.)`
    : OFFICE_NETWORK_DENIED_MESSAGE;
}

/* Sirf ye roles restrict kiye ja sakte hain. admin / super-admin jaan-bujh kar
 * bahar rakhe gaye hain taaki company kabhi apne hi CRM se lock out na ho. */
export const ENFORCEABLE_ROLES = ["employee"] as const;
export type EnforceableRole = (typeof ENFORCEABLE_ROLES)[number];

export type OfficeIpRow = {
  id: string;
  label: string;             // "Office Fiber (Primary)"
  value: string;             // 49.36.1.10 | 49.36.1.0/24 | 49.36.1.* | 49.36.1.10-49.36.1.50
  status: "Active" | "Inactive";
  note?: string;
  createdAt: string;
  createdBy?: string;        // user id jisne add kiya
};

export type OfficeNetConfig = {
  enabled: boolean;          // master switch
  roles: string[];           // in roles pe check lagega (default: employee)
  allowPrivate: boolean;     // LAN/localhost se aayi request ko office maano
};

export const DEFAULT_CONFIG: OfficeNetConfig = {
  enabled: true,
  roles: ["employee"],
  allowPrivate: false,        // Strict office network verification (home/personal IPs blocked)
};

/* ── env-based rules (optional) ───────────────────────────────────────────────
 * DB ke alawa .env se bhi IP diye ja sakte hain — deploy ke waqt handy:
 *   OFFICE_ALLOWED_IPS=49.36.1.10, 103.21.58.0/24
 * Ye rules UI se delete nahi hote (server-owned).                             */
export function envRules(): string[] {
  return String(process.env.OFFICE_ALLOWED_IPS || "")
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/* Proxy/CDN ke headers pe bharosa karein ya nahi. App agar seedha internet pe
 * expose hai (koi reverse proxy nahi) to OFFICE_NET_TRUST_PROXY=false rakhein,
 * warna client khud x-forwarded-for bhej kar check bypass kar sakta hai. */
const TRUST_PROXY = String(process.env.OFFICE_NET_TRUST_PROXY ?? "true").toLowerCase() !== "false";

/* ── IP helpers ───────────────────────────────────────────────────────────── */

// "::ffff:1.2.3.4" → "1.2.3.4", "[::1]:443" → "::1", "1.2.3.4:5678" → "1.2.3.4"
export function normalizeIp(raw: unknown): string {
  let ip = String(raw ?? "").trim();
  if (!ip) return "";
  if (ip.startsWith('"')) ip = ip.replace(/"/g, "").trim();
  if (ip.startsWith("[")) {
    const end = ip.indexOf("]");
    ip = end > 0 ? ip.slice(1, end) : ip.slice(1);
  } else if (ip.includes(".") && (ip.match(/:/g) || []).length === 1) {
    ip = ip.split(":")[0];                       // IPv4 with port
  }
  if (/^::ffff:/i.test(ip)) ip = ip.slice(7);    // IPv4-mapped IPv6
  ip = ip.split("%")[0];                         // fe80::1%eth0 → fe80::1
  return ip.toLowerCase();
}

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export function isIpv4(ip: string): boolean {
  const m = IPV4_RE.exec(ip);
  return !!m && m.slice(1).every((p) => Number(p) >= 0 && Number(p) <= 255);
}

function ipv4ToLong(ip: string): number | null {
  const m = IPV4_RE.exec(ip);
  if (!m) return null;
  let n = 0;
  for (let i = 1; i <= 4; i++) {
    const p = Number(m[i]);
    if (!Number.isInteger(p) || p < 0 || p > 255) return null;
    n = n * 256 + p;
  }
  return n;
}

// Loopback / LAN / link-local — yaani request internet se nahi aayi.
export function isPrivateIp(ip: string): boolean {
  if (!ip) return true;                          // pata hi nahi chala → private maano
  if (ip === "::1" || ip === "localhost") return true;
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  const n = ipv4ToLong(ip);
  if (n === null) return false;
  return (
    (n >= 0x7f000000 && n <= 0x7fffffff) ||      // 127.0.0.0/8
    (n >= 0x0a000000 && n <= 0x0affffff) ||      // 10.0.0.0/8
    (n >= 0xac100000 && n <= 0xac1fffff) ||      // 172.16.0.0/12
    (n >= 0xc0a80000 && n <= 0xc0a8ffff) ||      // 192.168.0.0/16
    (n >= 0xa9fe0000 && n <= 0xa9feffff) ||      // 169.254.0.0/16
    n === 0
  );
}

/* Ek rule ke against IP match karta hai. Supported rule formats:
 *   1.2.3.4                exact IP (IPv4 ya IPv6)
 *   1.2.3.0/24             CIDR block
 *   1.2.3.*                wildcard (last octet kuch bhi)
 *   1.2.3.10-1.2.3.50      range   (1.2.3.10-50 bhi chalega)                */
export function matchesRule(ip: string, rule: string): boolean {
  const target = normalizeIp(ip);
  const r = String(rule || "").trim().toLowerCase();
  if (!target || !r) return false;

  if (r.includes("/")) {                                   // CIDR
    const [base, bitsRaw] = r.split("/");
    const bits = Number(bitsRaw);
    const a = ipv4ToLong(normalizeIp(base));
    const b = ipv4ToLong(target);
    if (a === null || b === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false;
    if (bits === 0) return true;
    const mask = bits === 32 ? -1 : ~((1 << (32 - bits)) - 1);
    return (a & mask) >>> 0 === (b & mask) >>> 0;
  }

  if (r.includes("*")) {                                   // wildcard (IPv4 and IPv6)
    if (r.includes(":")) {
      const pattern = "^" + r.replace(/:/g, "\\:").replace(/\*/g, "[0-9a-fA-F:]+") + "$";
      return new RegExp(pattern, "i").test(target);
    }
    const prefix = r.replace(/\*+/g, "").replace(/\.$/, "");
    return target.startsWith(prefix + ".") || target === prefix;
  }

  if (r.includes("-")) {                                   // range
    const [fromRaw, toRaw] = r.split("-").map((s) => s.trim());
    const from = ipv4ToLong(normalizeIp(fromRaw));
    const to = /^\d{1,3}$/.test(toRaw)
      ? ipv4ToLong(normalizeIp(fromRaw).replace(/\d{1,3}$/, toRaw))
      : ipv4ToLong(normalizeIp(toRaw));
    const n = ipv4ToLong(target);
    if (from === null || to === null || n === null) return false;
    return n >= Math.min(from, to) && n <= Math.max(from, to);
  }

  return normalizeIp(r) === target;                        // exact
}

// Admin UI se aaya rule valid hai ya nahi (save se pehle check hota hai).
export function isValidRule(rule: string): boolean {
  const r = String(rule || "").trim();
  if (!r || r.length > 64) return false;
  if (r.includes("/")) {
    const [base, bits] = r.split("/");
    return isIpv4(normalizeIp(base)) && /^\d{1,2}$/.test(bits) && Number(bits) >= 8 && Number(bits) <= 32;
  }
  if (r.includes("*")) {
    if (r.includes(":")) return true;
    return /^\d{1,3}(\.(\d{1,3}|\*)){3}$/.test(r) && r.split(".").length === 4;
  }
  if (r.includes("-")) {
    const [a, b] = r.split("-").map((s) => s.trim());
    return isIpv4(normalizeIp(a)) && (/^\d{1,3}$/.test(b) || isIpv4(normalizeIp(b)));
  }
  const ip = normalizeIp(r);
  return isIpv4(ip) || /^[0-9a-f:]{3,45}$/.test(ip);       // IPv4 ya IPv6
}

/* ── caller ka public IP ──────────────────────────────────────────────────── */
export function getClientIp(req: NextRequest): string {
  const h = req.headers;
  if (TRUST_PROXY) {
    // Cloudflare / Nginx / Vercel — sabse bharosemand pehle.
    const cf = h.get("cf-connecting-ip");
    if (cf) return normalizeIp(cf);
    const xff = h.get("x-forwarded-for");
    if (xff) {
      const first = xff.split(",")[0];
      if (first?.trim()) return normalizeIp(first);
    }
    const real = h.get("x-real-ip");
    if (real) return normalizeIp(real);
    const fwd = h.get("forwarded");              // RFC 7239 → for=1.2.3.4
    if (fwd) {
      const m = /for=("?\[?)([^;,"\]]+)/i.exec(fwd);
      if (m?.[2]) return normalizeIp(m[2]);
    }
  }
  // Direct connection fallback (Next runtime har jagah expose nahi karta).
  const anyReq = req as any;
  return normalizeIp(anyReq?.ip || anyReq?.socket?.remoteAddress || "");
}

/* ── config store (ek hi row, id = "config") ──────────────────────────────── */
function sanitizeConfig(raw: any): OfficeNetConfig {
  const roles = Array.isArray(raw?.roles)
    ? raw.roles.map(String).filter((r: string) => (ENFORCEABLE_ROLES as readonly string[]).includes(r))
    : DEFAULT_CONFIG.roles;
  return {
    enabled: raw?.enabled !== false,
    // admin / super-admin ko yahan add karna server-side hi block hai
    roles: roles.length ? Array.from(new Set(roles)) : [],
    // DEFAULT_CONFIG.allowPrivate false (strict) hai, par yahan `!== false` tha —
    // matlab field missing hote hi wo TRUE ban jaata aur strict mode chup-chaap
    // band ho jaata. Ab default wahi hai jo DEFAULT_CONFIG kehta hai.
    allowPrivate: raw?.allowPrivate === true,
  };
}

export async function readConfig(): Promise<OfficeNetConfig> {
  try {
    const rows = await readAllAsync<any>(OFFICE_CONFIG_COL);
    const row = rows.find((r) => String(r?.id) === "config");
    return row ? sanitizeConfig(row) : { ...DEFAULT_CONFIG };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export async function writeConfig(patch: Partial<OfficeNetConfig>, by?: string): Promise<OfficeNetConfig> {
  const next = sanitizeConfig({ ...(await readConfig()), ...patch });
  await writeAllAsync(OFFICE_CONFIG_COL, [
    { id: "config", ...next, updatedAt: new Date().toISOString(), updatedBy: by || "" },
  ]);
  return next;
}

/* ── whitelist CRUD ───────────────────────────────────────────────────────── */
export async function listIps(): Promise<OfficeIpRow[]> {
  try {
    return await readAllAsync<OfficeIpRow>(OFFICE_IPS_COL);
  } catch {
    return [];
  }
}

export async function addIp(input: Partial<OfficeIpRow>, by?: string): Promise<OfficeIpRow> {
  const value = String(input.value || "").trim();
  if (!isValidRule(value)) throw new Error("IP / range sahi format me nahi hai.");
  const rows = await listIps();
  if (rows.some((r) => r.value.toLowerCase() === value.toLowerCase()))
    throw new Error("Ye IP pehle se list me hai.");
  const row: OfficeIpRow = {
    id: genId("oip_"),
    label: String(input.label || "Office").slice(0, 60),
    value,
    status: input.status === "Inactive" ? "Inactive" : "Active",
    note: String(input.note || "").slice(0, 200),
    createdAt: new Date().toISOString(),
    createdBy: by || "",
  };
  await writeAllAsync(OFFICE_IPS_COL, [row, ...rows]);
  return row;
}

export async function updateIp(id: string, patch: Partial<OfficeIpRow>): Promise<OfficeIpRow> {
  const rows = await listIps();
  const i = rows.findIndex((r) => String(r.id) === String(id));
  if (i === -1) throw new Error("not found");
  const next: OfficeIpRow = { ...rows[i] };
  if (patch.label !== undefined) next.label = String(patch.label).slice(0, 60);
  if (patch.note !== undefined) next.note = String(patch.note).slice(0, 200);
  if (patch.status !== undefined) next.status = patch.status === "Inactive" ? "Inactive" : "Active";
  if (patch.value !== undefined) {
    const v = String(patch.value).trim();
    if (!isValidRule(v)) throw new Error("IP / range sahi format me nahi hai.");
    if (rows.some((r, j) => j !== i && r.value.toLowerCase() === v.toLowerCase()))
      throw new Error("Ye IP pehle se list me hai.");
    next.value = v;
  }
  rows[i] = next;
  await writeAllAsync(OFFICE_IPS_COL, rows);
  return next;
}

export async function deleteIp(id: string): Promise<boolean> {
  const rows = await listIps();
  const next = rows.filter((r) => String(r.id) !== String(id));
  if (next.length === rows.length) return false;
  await writeAllAsync(OFFICE_IPS_COL, next);
  return true;
}

/* ── THE CHECK ────────────────────────────────────────────────────────────── */
export type OfficeNetVerdict = {
  ok: boolean;               // login allow karein?
  ip: string;                // server ne jo IP dekha
  enforced: boolean;         // is role pe check laga tha?
  reason:
    | "disabled"             // feature OFF
    | "role-exempt"          // admin / super-admin / config me nahi
    | "no-rules"             // koi active office IP set hi nahi
    | "private-network"      // LAN/localhost se request
    | "ip-unknown"           // server ko caller ka IP mila hi nahi
    | "match"                // office IP se match hua
    | "no-match";            // bahar ke network se
  matched?: string;
};

// Sab active rules — DB (Active rows) + .env wale.
export async function activeRules(): Promise<string[]> {
  const fromDb = (await listIps()).filter((r) => r.status !== "Inactive").map((r) => r.value);
  return [...envRules(), ...fromDb].filter(Boolean);
}

export async function checkOfficeNetwork(req: NextRequest, role?: string): Promise<OfficeNetVerdict> {
  const ip = getClientIp(req);
  const cfg = await readConfig();
  const roleId = String(role || "").toLowerCase();

  // 1) Sirf wahi role jo config me chuna gaya ho. admin / super-admin us list me
  //    aa hi nahi sakte (sanitizeConfig unhe chhaan deta hai) — company kabhi
  //    apne hi CRM se lock out na ho.
  //    Pehle yahan seedha ENFORCEABLE_ROLES dekha jaata tha, isliye Super Admin
  //    panel se "employee" hata dene par bhi enforcement chalta rehta tha.
  const enforcedRoles = (cfg.roles || []).filter((r) =>
    (ENFORCEABLE_ROLES as readonly string[]).includes(r));
  if (!enforcedRoles.includes(roleId)) {
    return { ok: true, ip, enforced: false, reason: "role-exempt" };
  }

  // 2) Feature OFF -> allow
  if (!cfg.enabled) {
    return { ok: true, ip, enforced: false, reason: "disabled" };
  }

  // 3) Server ko caller ka IP mila hi nahi (reverse proxy ne header nahi bheja,
  //    runtime ne socket expose nahi kiya). Ye network ki galti nahi, HOSTING ki
  //    galti hai — iske liye poori team ko bahar kar dena galat hai. Allow karke
  //    login history me nishaan chhod dete hain taaki pakda ja sake.
  //    (Pehle khali IP kisi rule se match nahi karta tha, to har employee block
  //    ho jaata tha — chahe wo office Wi-Fi par hi kyun na baitha ho.)
  if (!ip) {
    return { ok: true, ip, enforced: true, reason: "ip-unknown" };
  }

  // 4) LAN / localhost request (local development) -> allow
  if (isPrivateIp(ip) && (cfg.allowPrivate || process.env.NODE_ENV !== "production")) {
    return { ok: true, ip, enforced: true, reason: "private-network" };
  }

  // 5) Koi active rule set hi nahi -> allow (feature abhi setup nahi hua)
  const rules = await activeRules();
  if (!rules.length) {
    return { ok: true, ip, enforced: true, reason: "no-rules" };
  }

  // 6) Whitelist se milao
  const matched = rules.find((r) => matchesRule(ip, r));
  if (matched) {
    return { ok: true, ip, enforced: true, reason: "match", matched };
  }

  // Personal mobile / ghar ka network -> block
  return { ok: false, ip, enforced: true, reason: "no-match" };
}

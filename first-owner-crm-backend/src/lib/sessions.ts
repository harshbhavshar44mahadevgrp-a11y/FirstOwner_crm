// ─────────────────────────────────────────────────────────────────────────────
// sessions.ts — SERVER-SIDE LOGIN SESSION  (SERVER ONLY)
//
// Ab tak "kaun logged in hai" sirf browser ke localStorage me ek user-id thi.
// Uska matlab tha ki koi bhi banda localStorage me doosri id likh kar us user
// ban sakta tha, aur API ko kuch pata hi nahi chalta tha.
//
// Ab login (password ya passkey, dono) ke baad SERVER ek random token banata
// hai aur usse apne paas rakhta hai. Har API call us token ke saath aati hai;
// server hi decide karta hai ki wo kis user ka hai aur uska role kya hai.
// Browser se role / identity badalna ab mumkin nahi.
//
//   • Token 64 hex char ka crypto-random hai — guess nahi ho sakta.
//   • Store me token ka SHA-256 hash rehta hai, token khud nahi. Data leak ho
//     bhi jaye to usse kisi ki session nahi churayi ja sakti.
//   • 12 ghante baad apne aap expire (office ka ek din). Har use pe aage badhta
//     hai, isliye kaam karte-karte beech me logout nahi hota.
//   • Ek user ke ek se zyada device chal sakte hain — har device ki apni row.
//
// Storage: crm_sessions collection (db.ts). readAllAsync/writeAllAsync isliye
// use kiye hain kyunki sync readAll serverless pe cold lambda me khali aata hai.
// ─────────────────────────────────────────────────────────────────────────────
import crypto from "crypto";
import type { NextRequest } from "next/server";
import { readAllAsync, writeAllAsync, genId } from "./db";

const COL = "crm_sessions";

/** Kitni der tak session zinda rahe (last use se). */
const TTL_MS = 12 * 60 * 60 * 1000;          // 12 ghante

/** Ek user ke itne se zyada active device nahi — sabse purana khud hat jata hai. */
const MAX_PER_USER = 10;

/** Poore store me itni se zyada rows nahi (safety valve). */
const MAX_ROWS = 2000;

export type SessionRow = {
  id: string;
  userId: string;
  username: string;
  role: string;
  tokenHash: string;        // sha256(token) — kabhi token khud nahi
  how: "password" | "passkey";
  ua: string;
  ip: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
};

/** Jo client ko jata hai. `token` sirf ek baar — banate waqt. */
export type IssuedSession = { token: string; expiresAt: string };

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

const isAlive = (s: SessionRow, now = Date.now()) =>
  !!s?.expiresAt && new Date(s.expiresAt).getTime() > now;

/** Expire ho chuki rows hata do — har read/write pe apne aap safai. */
const prune = (rows: SessionRow[], now = Date.now()) =>
  rows.filter((s) => isAlive(s, now)).slice(0, MAX_ROWS);

/* ── issue ────────────────────────────────────────────────────────────────── */

export async function createSession(
  user: { id: string; username?: string; role?: string },
  opts: { how?: "password" | "passkey"; ua?: string; ip?: string } = {},
): Promise<IssuedSession> {
  // 32 random bytes = 256 bit. Ye asli token hai jo sirf ab, ek baar, bahar jata hai.
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  const expiresAt = new Date(now + TTL_MS).toISOString();

  const row: SessionRow = {
    id: genId("sess_"),
    userId: String(user.id),
    username: String(user.username || ""),
    role: String(user.role || ""),
    tokenHash: sha256(token),
    how: opts.how || "password",
    ua: String(opts.ua || "").slice(0, 200),
    ip: String(opts.ip || ""),
    createdAt: new Date(now).toISOString(),
    lastUsedAt: new Date(now).toISOString(),
    expiresAt,
  };

  const raw = await readAllAsync<SessionRow>(COL);
  const rows = prune(raw, now);

  // Ek user ke purane device limit se zyada ho gaye to sabse purana hata do.
  const mine = rows.filter((s) => s.userId === row.userId)
    .sort((a, b) => String(b.lastUsedAt).localeCompare(String(a.lastUsedAt)));
  const drop = new Set(mine.slice(MAX_PER_USER - 1).map((s) => s.id));

  await writeAllAsync(COL, [row, ...rows.filter((s) => !drop.has(s.id))], raw);
  return { token, expiresAt };
}

/* ── verify ───────────────────────────────────────────────────────────────── */

/** Token valid hai to us session ki row, warna null. Use karte hi TTL aage badh jati hai. */
export async function verifySession(token: string): Promise<SessionRow | null> {
  const t = String(token || "").trim();
  // 64 hex char — is shape ke alawa kuch bhi ho to DB tak jaane ki zarurat nahi.
  if (!/^[a-f0-9]{64}$/i.test(t)) return null;

  const hash = sha256(t);
  const now = Date.now();
  const rows = await readAllAsync<SessionRow>(COL);
  const found = rows.find((s) => s?.tokenHash === hash);
  if (!found || !isAlive(found, now)) return null;

  // Sliding expiry — kaam karte rehne se session zinda rehti hai. Har request pe
  // likhna mehnga hai, isliye tabhi likhte hain jab 5 min se zyada purani ho.
  const lastUsed = new Date(found.lastUsedAt || 0).getTime();
  if (now - lastUsed > 5 * 60 * 1000) {
    const next = prune(rows, now).map((s) =>
      s.id === found.id
        ? { ...s, lastUsedAt: new Date(now).toISOString(), expiresAt: new Date(now + TTL_MS).toISOString() }
        : s);
    await writeAllAsync(COL, next, rows);
  }
  return found;
}

/* ── revoke ───────────────────────────────────────────────────────────────── */

/** Logout — sirf yahi device. */
export async function revokeSession(token: string): Promise<boolean> {
  const t = String(token || "").trim();
  if (!/^[a-f0-9]{64}$/i.test(t)) return false;
  const hash = sha256(t);
  const rows = await readAllAsync<SessionRow>(COL);
  const next = prune(rows).filter((s) => s.tokenHash !== hash);
  if (next.length === prune(rows).length) return false;
  await writeAllAsync(COL, next, rows);
  return true;
}

/** Ek user ki SAARI sessions khatam — password badalne / employee nikalne par. */
export async function revokeAllForUser(userId: string): Promise<number> {
  const id = String(userId || "");
  if (!id) return 0;
  const raw = await readAllAsync<SessionRow>(COL);
  const rows = prune(raw);
  const next = rows.filter((s) => s.userId !== id);
  const removed = rows.length - next.length;
  if (removed) await writeAllAsync(COL, next, raw);
  return removed;
}

/** Kis-kis device pe login hai (admin panel / "mere devices"). Token kabhi nahi jata. */
export async function listSessions(userId?: string): Promise<Omit<SessionRow, "tokenHash">[]> {
  const rows = prune(await readAllAsync<SessionRow>(COL));
  const scoped = userId ? rows.filter((s) => s.userId === String(userId)) : rows;
  return scoped
    .sort((a, b) => String(b.lastUsedAt).localeCompare(String(a.lastUsedAt)))
    .map(({ tokenHash: _h, ...rest }) => rest);
}

/* ── request se token nikalo ──────────────────────────────────────────────── */

/**
 * Token teen jagah se aa sakta hai — jo pehle mile:
 *   Authorization: Bearer <token>     (standard)
 *   x-crm-session: <token>            (CRM ka apna header)
 *   cookie crm_session=<token>        (aage chal kar httpOnly cookie ke liye)
 */
export function tokenFromRequest(req: NextRequest): string {
  const auth = req.headers.get("authorization") || "";
  const m = /^Bearer\s+(.+)$/i.exec(auth.trim());
  if (m?.[1]) return m[1].trim();

  const h = req.headers.get("x-crm-session");
  if (h) return h.trim();

  const cookie = req.headers.get("cookie") || "";
  const c = /(?:^|;\s*)crm_session=([^;]+)/.exec(cookie);
  if (c?.[1]) return decodeURIComponent(c[1]).trim();

  return "";
}

/** Is request ka user kaun hai (koi session na ho to null). */
export async function sessionFromRequest(req: NextRequest): Promise<SessionRow | null> {
  const token = tokenFromRequest(req);
  return token ? verifySession(token) : null;
}

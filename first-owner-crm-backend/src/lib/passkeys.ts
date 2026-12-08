// ─────────────────────────────────────────────────────────────────────────────
// passkeys.ts — FACE / FINGERPRINT LOGIN (WebAuthn)  (SERVER ONLY)
//
// Kaise kaam karta hai (chhota sa):
//
//   REGISTER (ek baar, har device pe)
//     1. Server ek random "challenge" bhejta hai.
//     2. Device (Windows Hello / Face ID / phone) employee ka face/finger check
//        karta hai, phir apni PRIVATE key se challenge sign karta hai.
//     3. Server ke paas sirf PUBLIC key aati hai — wo yahan save hoti hai.
//
//   LOGIN (roz)
//     1. Server naya challenge bhejta hai.
//     2. Device face/finger check karke sign karta hai.
//     3. Server public key se signature verify karta hai → session issue.
//
// IMPORTANT — employee ka face/fingerprint SERVER PAR KABHI NAHI AATA. Wo device
// ke security chip (TPM / Secure Enclave) me hi rehta hai. Server ke paas sirf
// ek public key hai, jisse kuch chura nahi ja sakta. Isliye ye photo-se-face-
// match wale tarike se bilkul alag aur kaafi surakshit hai.
//
// Password ki tarah ye phishing-proof bhi hai: signature me origin bandha hota
// hai, isliye nakli site pe wahi passkey kaam nahi karegi.
// ─────────────────────────────────────────────────────────────────────────────
import type { NextRequest } from "next/server";
import { readAllAsync, writeAllAsync, genId } from "./db";

const CRED_COL = "crm_passkeys";
const CHAL_COL = "crm_passkey_challenges";

/** Challenge itni der me use ho jani chahiye, warna bekaar. */
const CHALLENGE_TTL_MS = 5 * 60 * 1000;      // 5 minute

export type PasskeyRow = {
  id: string;
  userId: string;
  username: string;
  credentialId: string;        // base64url
  publicKey: string;           // base64url (COSE)
  counter: number;
  transports?: string[];
  deviceLabel: string;         // "Windows Hello", "iPhone" — user ko dikhane ke liye
  backedUp?: boolean;
  createdAt: string;
  lastUsedAt?: string;
};

export type ChallengeRow = {
  id: string;
  key: string;                 // userId (register) ya "login" (discoverable login)
  challenge: string;
  type: "register" | "login";
  expiresAt: string;
};

/* ── RP (Relying Party) — kaunsi site ke liye passkey ban rahi hai ──────────
 *
 * rpID  = sirf domain            → "crm.firstowner.com" ya "localhost"
 * origin = poora URL             → "https://crm.firstowner.com"
 *
 * Ye request se nikalte hain taaki local dev aur live site dono pe apne aap
 * sahi rahe. Zarurat pade to .env se pakka kar sakte ho:
 *   CRM_RP_ID=crm.firstowner.com
 *   CRM_ORIGIN=https://crm.firstowner.com
 *
 * ⚠️ Passkey rpID se BANDHI hoti hai. Domain badla to purani passkeys kaam nahi
 * karengi — employees ko dobara register karna padega (password login chalta
 * rahega, isliye koi lock out nahi hoga).                                      */
export function rpFromRequest(req: NextRequest): { rpID: string; origin: string; rpName: string } {
  const envOrigin = String(process.env.CRM_ORIGIN || "").trim();
  const envRpId = String(process.env.CRM_RP_ID || "").trim();

  let origin = envOrigin || (req.headers.get("origin") || "").trim();
  if (!origin) {
    // Origin header na ho (same-origin navigation) to host se bana lete hain.
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
    const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
    origin = `${proto}://${host}`;
  }

  let rpID = envRpId;
  if (!rpID) {
    try { rpID = new URL(origin).hostname; } catch { rpID = "localhost"; }
  }

  return { rpID, origin, rpName: "First Owner CRM" };
}

/* ── challenge store ──────────────────────────────────────────────────────── */

const aliveChallenges = (rows: ChallengeRow[], now = Date.now()) =>
  (rows || []).filter((c) => c?.expiresAt && new Date(c.expiresAt).getTime() > now);

export async function saveChallenge(key: string, challenge: string, type: "register" | "login"): Promise<void> {
  const raw = await readAllAsync<ChallengeRow>(CHAL_COL);
  const rows = aliveChallenges(raw);
  // Ek key ki ek hi challenge — purani hata kar nayi.
  const next = rows.filter((c) => !(c.key === key && c.type === type));
  next.unshift({
    id: genId("chal_"),
    key,
    challenge,
    type,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS).toISOString(),
  });
  await writeAllAsync(CHAL_COL, next.slice(0, 200), raw);
}

/** Challenge nikal kar TURANT hata deta hai — ek challenge sirf ek baar chalti hai. */
export async function takeChallenge(key: string, type: "register" | "login"): Promise<string> {
  const rows = aliveChallenges(await readAllAsync<ChallengeRow>(CHAL_COL));
  const found = rows.find((c) => c.key === key && c.type === type);
  if (!found) return "";
  await writeAllAsync(CHAL_COL, rows.filter((c) => c.id !== found.id), rows);
  return found.challenge;
}

/* ── credential store ─────────────────────────────────────────────────────── */

export async function listPasskeys(userId?: string): Promise<PasskeyRow[]> {
  const rows = await readAllAsync<PasskeyRow>(CRED_COL);
  const scoped = userId ? rows.filter((p) => String(p.userId) === String(userId)) : rows;
  return scoped.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function findByCredentialId(credentialId: string): Promise<PasskeyRow | null> {
  const rows = await readAllAsync<PasskeyRow>(CRED_COL);
  return rows.find((p) => p.credentialId === credentialId) || null;
}

export async function addPasskey(row: Omit<PasskeyRow, "id" | "createdAt">): Promise<PasskeyRow> {
  const rows = await readAllAsync<PasskeyRow>(CRED_COL);
  // Wahi credential dobara register ho to purani replace — duplicate na bane.
  const next = rows.filter((p) => p.credentialId !== row.credentialId);
  const saved: PasskeyRow = { ...row, id: genId("pk_"), createdAt: new Date().toISOString() };
  await writeAllAsync(CRED_COL, [saved, ...next]);
  return saved;
}

export async function bumpPasskey(credentialId: string, counter: number): Promise<void> {
  const rows = await readAllAsync<PasskeyRow>(CRED_COL);
  const next = rows.map((p) =>
    p.credentialId === credentialId
      ? { ...p, counter, lastUsedAt: new Date().toISOString() }
      : p);
  await writeAllAsync(CRED_COL, next);
}

export async function deletePasskey(id: string, userId?: string): Promise<boolean> {
  const rows = await readAllAsync<PasskeyRow>(CRED_COL);
  const next = rows.filter((p) =>
    !(String(p.id) === String(id) && (!userId || String(p.userId) === String(userId))));
  if (next.length === rows.length) return false;
  await writeAllAsync(CRED_COL, next, rows);
  return true;
}

/** Employee delete hone par uski saari passkeys bhi jaayein. */
export async function deleteAllForUser(userId: string): Promise<number> {
  const rows = await readAllAsync<PasskeyRow>(CRED_COL);
  const next = rows.filter((p) => String(p.userId) !== String(userId));
  const removed = rows.length - next.length;
  if (removed) await writeAllAsync(CRED_COL, next, rows);
  return removed;
}

/**
 * User-agent se device ka naam.
 *
 * Sirf DEVICE ka naam — unlock ka tarika nahi. Pehle yahan "Windows (Hello)"
 * aur "iPhone (Face ID)" likha jaata tha, jo galat-fehmi paida karta tha:
 * label "Hello" kehta tha jabki asal me PIN laga hota tha. Kaunsa tarika laga
 * — face, fingerprint ya PIN — ye server ko pata hi nahi chalta; wo faisla
 * device khud karta hai apne hardware ke hisaab se (face ke liye IR camera
 * chahiye, jo har laptop me nahi hota).
 */
export function deviceLabelFrom(ua: string): string {
  const s = String(ua || "");
  if (/iPhone/i.test(s)) return "iPhone";
  if (/iPad/i.test(s)) return "iPad";
  if (/Android/i.test(s)) return "Android phone";
  if (/Mac OS X|Macintosh/i.test(s)) return "Mac";
  if (/Windows/i.test(s)) return "Windows laptop";
  if (/Linux/i.test(s)) return "Linux device";
  return "Device";
}

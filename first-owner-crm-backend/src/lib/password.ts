// ─────────────────────────────────────────────────────────────────────────────
// password.ts — password hash / verify  (SERVER ONLY)
//
// Pehle ye dono function auth/route.ts ke andar the. Ab passkey route ko bhi
// chahiye (nayi passkey add karne se pehle password confirm hota hai), isliye
// ek hi jagah rakh diya — do jagah copy rakhne se ek din dono alag ho jaate.
//
// Format: "<salt>:<scrypt-hash>" — dono hex me.
// ─────────────────────────────────────────────────────────────────────────────
import crypto from "crypto";

const hash = (password: string, salt: string) =>
  crypto.scryptSync(password, salt, 32).toString("hex");

export function makePwd(password: string): string {
  const salt = crypto.randomBytes(12).toString("hex");
  return `${salt}:${hash(password, salt)}`;
}

export function verifyPwd(password: string, stored?: string): boolean {
  if (!stored) return false;
  if (stored === password) return true;          // legacy plain-text rows
  if (!stored.includes(":")) return false;
  try {
    const [salt, want] = stored.split(":");
    const got = hash(password, salt);
    const a = Buffer.from(got, "hex");
    const b = Buffer.from(want, "hex");
    // Length pehle check — timingSafeEqual alag length pe throw karta hai.
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

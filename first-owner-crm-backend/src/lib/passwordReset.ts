import crypto from "crypto";
import { readAllAsync, writeAllAsync, genId } from "@/lib/db";

/*
 * passwordReset.ts — SUPER ADMIN ka "Forgot Password".
 *
 * Password bhool jaane par CRM ka koi dusra raasta nahi tha — super admin ka
 * password gaya to poora panel band. Ab reset ka code email par jata hai aur
 * usi code se naya password set hota hai.
 *
 * Tay kiye hue do taale (jaan-boojh kar sakht rakhe hain):
 *
 *  1) CODE SIRF EK HI, PEHLE SE TAY, ADDRESS PAR JATA HAI
 *     (RESET_EMAIL env, default harshbhavshar44@gmail.com). Request me koi
 *     email nahi liya jata — warna jo bhi "forgot password" dabaye wo code
 *     apne inbox me mangwa sakta. Isi liye user row ka email bhi nahi, kyunki
 *     wo User Management se badla ja sakta hai.
 *
 *  2) SIRF super-admin ke liye. Baaki sabka password super admin khud User
 *     Management se badal deta hai.
 *
 * Mailer set na ho to feature CHUP-CHAAP kaam karne ka natak nahi karta — saaf
 * mana kar deta hai. (OTP me ulta hai: wahan provider na ho to OTP skip ho
 * jata hai, kyunki password phir bhi maanga jata hai. Yahan to code HI taala
 * hai, isliye yahan fail-closed hi theek hai.)
 */

const COL = "crm_pwd_reset";
const TTL_MS = 15 * 60 * 1000;  // code 15 minute chalta hai
const MAX_TRIES = 5;            // 5 galat try ke baad challenge khatam
const RESEND_MS = 60 * 1000;    // dobara bhejne se pehle 60 second

/** Code isi address par jata hai — request se nahi aata. */
export const resetEmail = () =>
  String(process.env.RESET_EMAIL || "harshbhavshar44@gmail.com").trim();

type ResetRow = {
  id: string;
  userId: string;
  codeHash: string;
  expiresAt: string;
  tries: number;
  createdAt: string;
  usedAt?: string;
};

const digitsOnly = (v: string) => String(v || "").replace(/\D/g, "");

const hash = (code: string, id: string) =>
  crypto.createHash("sha256").update(`${id}:${code}`).digest("hex");

const sixDigits = () => String(crypto.randomInt(100000, 1000000));

/** "harshbhavshar44@gmail.com" → "har••••@gmail.com" (screen par poora nahi) */
export function maskEmail(v: string): string {
  const [name, domain] = String(v || "").split("@");
  if (!domain) return "";
  return `${name.slice(0, 3)}••••@${domain}`;
}

/** Mailer set hai? Bina iske reset chalu nahi hota. */
export function resetEnabled(): boolean {
  return !!mailer();
}

function mailer(): "resend" | "log" | null {
  if (process.env.RESEND_API_KEY) return "resend";
  // "log" sirf testing ke liye — code server ke log me chhapta hai, mail nahi
  // jati. Isliye ye khud se chalu nahi hota, explicitly set karna padta hai.
  if (String(process.env.RESET_MAILER || "").toLowerCase() === "log") return "log";
  return null;
}

async function sendResetMail(to: string, code: string): Promise<void> {
  const how = mailer();
  if (how === "log") {
    console.log(`[password-reset] ${to} → code ${code}`);
    return;
  }
  const from = process.env.RESET_FROM || "First Owner CRM <onboarding@resend.dev>";
  /*
   * `from` sirf VERIFIED DOMAIN ka ho sakta hai — Resend (ya koi bhi provider)
   * gmail.com se mail nahi bhej sakta, kyunki wo domain hamara nahi hai. Jis
   * gmail par jawab chahiye wo Reply-To me jata hai: mail aati hai company ke
   * domain se, aur reply dabate hi wahi gmail khulta hai.
   */
  const replyTo = process.env.RESET_REPLY_TO || "";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      ...(replyTo ? { reply_to: [replyTo] } : {}),
      subject: `First Owner CRM — password reset code ${code}`,
      text:
        `Your First Owner CRM password reset code: ${code}\n\n` +
        `This code is valid for 15 minutes.\n\n` +
        `If you did not request a reset, ignore this email — ` +
        `your password cannot be changed without this code.`,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Reset email failed —HTTP ${res.status} ${body.slice(0, 160)}`);
  }
}

async function rows(): Promise<ResetRow[]> {
  return (await readAllAsync<ResetRow>(COL)) || [];
}

/** Expire / use ho chuke challenge chhant deta hai. */
const alive = (list: ResetRow[]) => {
  const now = Date.now();
  return list.filter((r) => !r.usedAt && new Date(r.expiresAt).getTime() > now);
};

/**
 * Reset code banao aur bhejo. challengeId wapas aati hai (code kabhi nahi).
 */
export async function startReset(
  user: { id: string },
): Promise<{ challengeId: string; masked: string }> {
  const list = alive(await rows());

  // Abhi abhi bheja hai to wahi challenge — har click par naya mail nahi.
  const recent = list.find(
    (r) => r.userId === user.id && Date.now() - new Date(r.createdAt).getTime() < RESEND_MS,
  );
  if (recent) return { challengeId: recent.id, masked: maskEmail(resetEmail()) };

  const id = genId("pwdreset_");
  const code = sixDigits();
  const row: ResetRow = {
    id,
    userId: user.id,
    codeHash: hash(code, id),
    expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    tries: 0,
    createdAt: new Date().toISOString(),
  };

  // Us user ka ek waqt me ek hi code chale.
  await writeAllAsync(COL, [row, ...list.filter((r) => r.userId !== user.id)].slice(0, 100), list);

  // Mail pehle, warna code to ban gaya par pahuncha kahin nahi — user atak
  // jata hai. Fail hone par challenge row rehne do, agla try usi ko replace
  // kar dega.
  await sendResetMail(resetEmail(), code);

  return { challengeId: id, masked: maskEmail(resetEmail()) };
}

/**
 * Code check karo. Sahi ho to userId milta hai aur challenge wahin use ho jata
 * hai (ek code, ek baar). Har galat try ginti me aata hai.
 */
export async function verifyReset(
  challengeId: string,
  code: string,
): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const list = await rows();
  const i = list.findIndex((r) => r.id === challengeId);
  if (i < 0) return { ok: false, error: "This reset request has expired. Please request a new code." };

  const row = list[i];
  if (row.usedAt) return { ok: false, error: "This code has already been used." };
  if (new Date(row.expiresAt).getTime() < Date.now())
    return { ok: false, error: "Code expired. Please request a new code." };
  if (row.tries >= MAX_TRIES)
    return { ok: false, error: "Too many incorrect attempts. Please request a new code." };

  const given = digitsOnly(code);
  if (given.length !== 6 || hash(given, row.id) !== row.codeHash) {
    list[i] = { ...row, tries: row.tries + 1 };
    await writeAllAsync(COL, list);
    const left = MAX_TRIES - list[i].tries;
    return {
      ok: false,
      error: left > 0 ? `Incorrect code. ${left} attempt(s) left.` : "Too many incorrect attempts. Please request a new code.",
    };
  }

  list[i] = { ...row, usedAt: new Date().toISOString() };
  await writeAllAsync(COL, list);
  return { ok: true, userId: row.userId };
}

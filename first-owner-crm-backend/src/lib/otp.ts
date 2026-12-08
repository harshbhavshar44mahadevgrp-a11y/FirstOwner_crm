import crypto from "crypto";
import { readAllAsync, writeAllAsync, genId } from "@/lib/db";

/*
 * otp.ts — login ka doosra taala (2-step verification).
 *
 * Pehle sirf password se CRM khul jata tha. Password kisi ko pata chal jaye
 * (ya leak ho jaye) to poora business data uske paas. Ab password sahi hone ke
 * BAAD user ke registered mobile par 6 digit ka code jata hai — wo code daale
 * bina koi session nahi banti, matlab CRM khulta hi nahi.
 *
 * SAFETY: OTP tabhi chalu hota hai jab bhejne ka rasta set ho (OTP_PROVIDER +
 * uski key). Warna feature CHUP rehta hai aur login pehle jaisa hi chalta hai —
 * warna ek missing env var poori team ko bahar kar deta.
 *
 * Jis user ka mobile number CRM me nahi hai uska OTP skip hota hai (warna wo
 * kabhi login hi nahi kar payega). Number User Management se bhar do.
 */

const COL = "crm_otp";
const TTL_MS = 5 * 60 * 1000;   // code 5 minute chalta hai
const MAX_TRIES = 5;            // 5 galat try ke baad challenge mar jata hai
const RESEND_MS = 60 * 1000;    // dobara bhejne se pehle 60 second

export type OtpRow = {
  id: string;
  userId: string;
  codeHash: string;
  mobile: string;
  expiresAt: string;
  tries: number;
  createdAt: string;
  usedAt?: string;
};

/** OTP chalu hai ya nahi — provider set hai tabhi. */
export function otpEnabled(): boolean {
  return !!provider();
}

function provider(): "fast2sms" | "msg91" | "twilio" | "log" | null {
  const p = String(process.env.OTP_PROVIDER || "").trim().toLowerCase();
  if (p === "fast2sms" && process.env.FAST2SMS_API_KEY) return "fast2sms";
  if (p === "msg91" && process.env.MSG91_AUTH_KEY) return "msg91";
  if (p === "twilio" && process.env.TWILIO_SID && process.env.TWILIO_TOKEN) return "twilio";
  // "log" sirf testing ke liye — code server ke log me chhapta hai, SMS nahi jata.
  if (p === "log") return "log";
  return null;
}

const digitsOnly = (v: string) => String(v || "").replace(/\D/g, "");

/** 10 digit Indian number nikalta hai (91/+91 hata kar). Na mile to "". */
export function normalizeMobile(v?: string): string {
  const d = digitsOnly(v || "");
  if (d.length === 10) return d;
  if (d.length === 12 && d.startsWith("91")) return d.slice(2);
  if (d.length === 11 && d.startsWith("0")) return d.slice(1);
  return "";
}

/** UI me "98765 43210" ki jagah "98••••3210" — poora number screen par nahi. */
export function maskMobile(v?: string): string {
  const m = normalizeMobile(v);
  if (!m) return "";
  return `${m.slice(0, 2)}••••${m.slice(-4)}`;
}

const hash = (code: string, id: string) =>
  crypto.createHash("sha256").update(`${id}:${code}`).digest("hex");

const sixDigits = () => String(crypto.randomInt(100000, 1000000));

async function rows(): Promise<OtpRow[]> {
  return (await readAllAsync<OtpRow>(COL)) || [];
}

/** Expire ho chuke / use ho chuke challenge hata deta hai. */
const alive = (list: OtpRow[]) => {
  const now = Date.now();
  return list.filter((r) => !r.usedAt && new Date(r.expiresAt).getTime() > now);
};

/**
 * Password verify hone ke baad call hota hai. Code banata hai, bhejta hai, aur
 * challenge id lautata hai. Code KABHI return nahi hota (sirf "log" provider me
 * server log me jata hai).
 */
export async function startOtp(
  user: { id: string; mobile?: string },
): Promise<{ challengeId: string; masked: string } | null> {
  const mobile = normalizeMobile(user.mobile);
  if (!otpEnabled() || !mobile) return null;

  const list = alive(await rows());

  // Thodi der pehle hi bheja hai to wahi challenge dubara de do — har click par
  // naya SMS bhejna paisa aur patience dono jalata hai.
  const recent = list.find(
    (r) => r.userId === user.id && Date.now() - new Date(r.createdAt).getTime() < RESEND_MS,
  );
  if (recent) return { challengeId: recent.id, masked: maskMobile(mobile) };

  const id = genId("otp_");
  const code = sixDigits();
  const row: OtpRow = {
    id,
    userId: user.id,
    codeHash: hash(code, id),
    mobile,
    expiresAt: new Date(Date.now() + TTL_MS).toISOString(),
    tries: 0,
    createdAt: new Date().toISOString(),
  };

  // Us user ke purane challenge hata kar naya — ek waqt me ek hi code chale.
  await writeAllAsync(COL, [row, ...list.filter((r) => r.userId !== user.id)].slice(0, 200), list);

  await sendSms(mobile, code);
  return { challengeId: id, masked: maskMobile(mobile) };
}

/**
 * Code check karta hai. Sahi ho to userId milta hai; warna saaf error message.
 * Har galat try ginti me aata hai — 5 ke baad challenge khatam.
 */
export async function verifyOtp(
  challengeId: string,
  code: string,
): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const list = await rows();
  const i = list.findIndex((r) => r.id === challengeId);
  if (i < 0) return { ok: false, error: "This code request has expired. Please log in again." };

  const row = list[i];
  if (row.usedAt) return { ok: false, error: "This code has already been used." };
  if (new Date(row.expiresAt).getTime() < Date.now())
    return { ok: false, error: "Code expired. Please log in again." };
  if (row.tries >= MAX_TRIES)
    return { ok: false, error: "Too many incorrect attempts. Please log in again." };

  const given = digitsOnly(code);
  if (given.length !== 6 || hash(given, row.id) !== row.codeHash) {
    list[i] = { ...row, tries: row.tries + 1 };
    await writeAllAsync(COL, list);
    const left = MAX_TRIES - list[i].tries;
    return {
      ok: false,
      error: left > 0 ? `Incorrect code. ${left} attempt(s) left.` : "Too many incorrect attempts. Please log in again.",
    };
  }

  // Ek code ek hi baar — verify hote hi band.
  list[i] = { ...row, usedAt: new Date().toISOString() };
  await writeAllAsync(COL, list);
  return { ok: true, userId: row.userId };
}

/* ── SMS bhejna ──────────────────────────────────────────────────────────── */

const TEXT = (code: string) =>
  `${code} — your First Owner CRM login code. It expires in 5 minutes. Do not share it with anyone.`;

async function sendSms(mobile: string, code: string): Promise<void> {
  const p = provider();
  try {
    if (p === "log") {
      // Sirf testing. Production me kabhi mat chhodna.
      console.log(`[OTP] ${mobile} → ${code}`);
      return;
    }

    if (p === "fast2sms") {
      await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: String(process.env.FAST2SMS_API_KEY),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ route: "q", message: TEXT(code), numbers: mobile }),
      });
      return;
    }

    if (p === "msg91") {
      await fetch("https://control.msg91.com/api/v5/flow/", {
        method: "POST",
        headers: {
          authkey: String(process.env.MSG91_AUTH_KEY),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          template_id: process.env.MSG91_TEMPLATE_ID,
          recipients: [{ mobiles: `91${mobile}`, otp: code }],
        }),
      });
      return;
    }

    if (p === "twilio") {
      const sid = String(process.env.TWILIO_SID);
      const body = new URLSearchParams({
        To: `+91${mobile}`,
        From: String(process.env.TWILIO_FROM || ""),
        Body: TEXT(code),
      });
      await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization:
            "Basic " + Buffer.from(`${sid}:${process.env.TWILIO_TOKEN}`).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });
      return;
    }
  } catch (err) {
    // SMS fail hone par bhi challenge zinda rehta hai — user "dubara bhejo"
    // dabakar phir koshish kar sakta hai.
    console.error("OTP send failed:", err);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// /api/crm/passkey — FACE / FINGERPRINT LOGIN ka API
//
//   POST { op:"registerStart",  userId, password? }  → options + handle
//   POST { op:"registerFinish", handle, response, label? } → passkey saved
//   POST { op:"loginStart" }                          → options + handle
//   POST { op:"loginFinish",  handle, response }      → { user, session }
//   POST { op:"list",   userId }                      → us user ki passkeys
//   POST { op:"delete", userId, id }                  → ek passkey hatao
//
// Register karne se pehle PASSWORD confirm hota hai (ya valid session honi
// chahiye) — warna koi bhi kisi ke naam par apni passkey jod deta aur uske
// account me ghus jaata.
//
// Login pe wahi Office-Network rule lagta hai jo password login pe lagta hai —
// passkey se wo bypass nahi hota.
// ─────────────────────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { readAllAsync, writeAll, genId } from "@/lib/db";
import { crmAuthed as authed, withCors, crmOptions } from "@/lib/crmAuth";
import { verifyPwd } from "@/lib/password";
import { createSession, sessionFromRequest } from "@/lib/sessions";
import { checkOfficeNetwork, deniedMessage } from "@/lib/officeNetwork";
import {
  rpFromRequest, saveChallenge, takeChallenge, listPasskeys, findByCredentialId,
  addPasskey, bumpPasskey, deletePasskey, deviceLabelFrom, type PasskeyRow,
} from "@/lib/passkeys";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USERS = "crm_users";

type CrmUser = {
  id: string; name: string; username: string; role: string;
  status: string; pwd?: string; photo?: string;
};

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

const safeUser = (u: CrmUser) => { const { pwd: _p, ...rest } = u; return rest; };

/** Uint8Array ⇄ base64url — public key store karne ke liye. */
const b64 = (u8: Uint8Array) => Buffer.from(u8).toString("base64url");
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, "base64url"));

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

export async function GET(req: NextRequest) {
  // Login screen ko sirf itna jaanna hai ki passkey login offer karein ya nahi.
  const all = await listPasskeys();
  return withCors(req, NextResponse.json({ ok: true, anyPasskeys: all.length > 0 }));
}

export async function POST(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  try {
    const b = await req.json();
    const op = String(b?.op || "");
    const { rpID, origin, rpName } = rpFromRequest(req);
    const ua = (req.headers.get("user-agent") || "").slice(0, 200);

    /* ── kis device pe passkey banegi — pehle pehchaan pakki karo ─────────── */
    if (op === "registerStart") {
      const userId = String(b?.userId || "");
      const users = await readAllAsync<CrmUser>(USERS);
      const user = users.find((u) => String(u.id) === userId);
      if (!user) return withCors(req, bad("User nahi mila", 404));
      if (user.status !== "Active") return withCors(req, bad("Ye account inactive hai.", 403));

      // Valid session ho to theek, warna password confirm karna hoga.
      const sess = await sessionFromRequest(req);
      const bySession = sess && String(sess.userId) === userId;
      if (!bySession && !verifyPwd(String(b?.password || ""), user.pwd)) {
        return withCors(req, bad("Password confirm karo — tabhi nayi passkey ban sakti hai.", 401));
      }

      const existing = await listPasskeys(userId);
      const options = await generateRegistrationOptions({
        rpName, rpID,
        userName: user.username,
        userDisplayName: user.name,
        userID: new Uint8Array(Buffer.from(String(user.id))),
        attestationType: "none",
        // Jo device pehle se registered hai wo dobara na pooche
        excludeCredentials: existing.map((p) => ({
          id: p.credentialId,
          transports: p.transports as any,
        })),
        authenticatorSelection: {
          // Laptop/phone ka apna Hello / Face ID / Touch ID — USB key nahi
          authenticatorAttachment: "platform",
          // Passkey device par save ho taaki username type karne ki zarurat na pade
          residentKey: "required",
          // Face / fingerprint / PIN — sirf "device paas hai" kaafi nahi
          userVerification: "required",
        },
      });

      const handle = genId("h_");
      await saveChallenge(handle, options.challenge, "register");
      return withCors(req, NextResponse.json({ ok: true, options, handle }));
    }

    if (op === "registerFinish") {
      const handle = String(b?.handle || "");
      const expectedChallenge = await takeChallenge(handle, "register");
      if (!expectedChallenge) {
        return withCors(req, bad("Time nikal gaya — dobara koshish karo.", 400));
      }

      const userId = String(b?.userId || "");
      const users = await readAllAsync<CrmUser>(USERS);
      const user = users.find((u) => String(u.id) === userId);
      if (!user) return withCors(req, bad("User nahi mila", 404));

      const v = await verifyRegistrationResponse({
        response: b?.response,
        expectedChallenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
      });
      if (!v.verified || !v.registrationInfo) {
        return withCors(req, bad("Passkey verify nahi ho payi.", 400));
      }

      const { credential, credentialBackedUp } = v.registrationInfo;
      const saved = await addPasskey({
        userId: String(user.id),
        username: user.username,
        credentialId: credential.id,
        publicKey: b64(credential.publicKey),
        counter: credential.counter,
        transports: credential.transports,
        deviceLabel: String(b?.label || "").trim() || deviceLabelFrom(ua),
        backedUp: !!credentialBackedUp,
      });

      const { publicKey: _pk, ...shown } = saved;
      return withCors(req, NextResponse.json({ ok: true, passkey: shown }));
    }

    /* ── roz ka login ────────────────────────────────────────────────────── */
    if (op === "loginStart") {
      // allowCredentials nahi bhej rahe — device khud dikhata hai kaun si passkey
      // hai. Isse username type karne ki zarurat hi nahi padti, aur ye bhi leak
      // nahi hota ki kis username ki passkey exist karti hai.
      const options = await generateAuthenticationOptions({
        rpID,
        userVerification: "required",
      });
      const handle = genId("h_");
      await saveChallenge(handle, options.challenge, "login");
      return withCors(req, NextResponse.json({ ok: true, options, handle }));
    }

    if (op === "loginFinish") {
      const handle = String(b?.handle || "");
      const expectedChallenge = await takeChallenge(handle, "login");
      if (!expectedChallenge) {
        return withCors(req, bad("Time nikal gaya — dobara koshish karo.", 400));
      }

      const response = b?.response;
      const credentialId = String(response?.id || "");
      const stored: PasskeyRow | null = await findByCredentialId(credentialId);
      if (!stored) return withCors(req, bad("Ye passkey is CRM me registered nahi hai.", 401));

      const users = await readAllAsync<CrmUser>(USERS);
      const user = users.find((u) => String(u.id) === String(stored.userId));
      if (!user) return withCors(req, bad("Is passkey ka user ab maujood nahi hai.", 401));
      if (user.status !== "Active") {
        return withCors(req, bad("Ye account inactive hai. Admin se baat karo.", 403));
      }

      const v = await verifyAuthenticationResponse({
        response,
        expectedChallenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
        credential: {
          id: stored.credentialId,
          publicKey: unb64(stored.publicKey),
          counter: stored.counter,
          transports: stored.transports as any,
        },
      });
      if (!v.verified) return withCors(req, bad("Face / fingerprint verify nahi hua.", 401));

      // Counter aage badhao — chura kar dobara chalayi gayi response pakdi jaati hai.
      await bumpPasskey(stored.credentialId, v.authenticationInfo.newCounter);

      // Office-network rule passkey pe bhi utna hi lagta hai jitna password pe.
      const net = await checkOfficeNetwork(req, user.role);
      if (!net.ok) {
        try {
          const hist = await readAllAsync<any>("crm_login_history");
          hist.unshift({
            id: genId("login_"), userId: user.id, username: user.username, name: user.name,
            at: new Date().toISOString(), ip: net.ip, ua,
            how: "passkey", blocked: "office-network", netReason: net.reason,
          });
          writeAll("crm_login_history", hist.slice(0, 500));
        } catch {}
        return withCors(req, bad(deniedMessage(net.ip), 403));
      }

      const session = await createSession(user, { how: "passkey", ua, ip: net.ip });

      try {
        const hist = await readAllAsync<any>("crm_login_history");
        hist.unshift({
          id: genId("login_"), userId: user.id, username: user.username, name: user.name,
          at: new Date().toISOString(), ip: net.ip, ua,
          how: "passkey", device: stored.deviceLabel, netReason: net.reason,
        });
        writeAll("crm_login_history", hist.slice(0, 500));
      } catch {}

      return withCors(req, NextResponse.json({
        ok: true,
        user: safeUser(user),
        session: session.token,
        expiresAt: session.expiresAt,
      }));
    }

    /* ── manage ──────────────────────────────────────────────────────────── */
    if (op === "list") {
      const userId = String(b?.userId || "");
      if (!userId) return withCors(req, bad("userId chahiye"));
      const rows = await listPasskeys(userId);
      // Public key bahar bhejne ki koi zarurat nahi.
      return withCors(req, NextResponse.json({
        ok: true,
        passkeys: rows.map(({ publicKey: _p, ...rest }) => rest),
      }));
    }

    if (op === "delete") {
      const userId = String(b?.userId || "");
      const id = String(b?.id || "");
      if (!userId || !id) return withCors(req, bad("userId aur id chahiye"));

      // Apni hi passkey hata sakte ho — session se, ya password confirm karke.
      const sess = await sessionFromRequest(req);
      if (!sess || String(sess.userId) !== userId) {
        const users = await readAllAsync<CrmUser>(USERS);
        const user = users.find((u) => String(u.id) === userId);
        if (!user || !verifyPwd(String(b?.password || ""), user.pwd)) {
          return withCors(req, bad("Password confirm karo.", 401));
        }
      }

      const done = await deletePasskey(id, userId);
      return withCors(req, done
        ? NextResponse.json({ ok: true })
        : bad("Passkey nahi mili", 404));
    }

    return withCors(req, bad("bad request"));
  } catch (err: any) {
    return withCors(req, bad(err?.message || "server error", 500));
  }
}

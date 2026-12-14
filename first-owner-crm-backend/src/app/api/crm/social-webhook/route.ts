// ─────────────────────────────────────────────────────────────────────────────
// Meta (WhatsApp / Instagram / Facebook / Lead Ads) ka lead webhook — NAYA CRM.
//
// Maqsad: Meta ka webhook is naye CRM par point ho, par lead DONO CRM me jaaye
// (naya + purana) — real-time, bina kisi timer/delay ke.
//
//   GET   → Meta verification handshake (hub.challenge)
//   POST  → (1) raw payload TURANT purane CRM ko forward (wo apne page-token se
//               full lead fetch + auto-reply karta hai, jaisa aaj karta hai)
//           (2) SAATH hi payload se naam/number nikaal ke naye CRM me lead banao
//               (WhatsApp/IG message me contact payload me hi hota hai — token
//               ki zaroorat nahi)
//           (3) Meta ko turant 200 do (warna wo retry karta rehta hai)
//
// SECURITY/REDUNDANCY: purane CRM ko forward SABSE PEHLE hota hai, isliye agar
// naye CRM ka apna save fail bhi ho to purana CRM lead kabhi miss nahi karta.
// ─────────────────────────────────────────────────────────────────────────────
import { NextRequest, NextResponse } from "next/server";
import { bridgeLead, type BridgeSource } from "@/lib/crmBridge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Meta dashboard me yahi verify token dalna hai (purane CRM jaisa hi rakha hai
// taaki compatibility rahe). Env se override ho sakta hai.
const VERIFY_TOKEN = process.env.META_VERIFY_TOKEN || "FIRST_OWNER_CRM_2026_META_WHATSAPP";
// Purana CRM webhook — yahan har payload forward hota hai (wo untouched chalta rahe).
const OLD_CRM_WEBHOOK =
  process.env.OLD_CRM_WEBHOOK || "https://crm.firstowner.com/api/meta-social-webhook.php";

// ── GET: Meta verification handshake ──
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mode = sp.get("hub.mode");
  const token = sp.get("hub.verify_token");
  const challenge = sp.get("hub.challenge");
  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    return new NextResponse(challenge || "", { status: 200 });
  }
  return new NextResponse("forbidden", { status: 403 });
}

// Purane CRM ko raw body + headers forward karo (fail ho to bhi aage badho).
async function forwardToOldCrm(rawBody: string, headers: Headers) {
  try {
    const fwd: Record<string, string> = { "Content-Type": "application/json" };
    // Meta ka signature header aage bhejo taaki purana CRM verify kar sake
    const sig = headers.get("x-hub-signature-256") || headers.get("x-hub-signature");
    if (sig) fwd["X-Hub-Signature-256"] = sig;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    await fetch(OLD_CRM_WEBHOOK, { method: "POST", headers: fwd, body: rawBody, signal: ctrl.signal });
    clearTimeout(t);
  } catch {
    // Purana CRM na mile to bhi Meta ko 200 dena zaroori hai; log-only.
  }
}

const str = (v: unknown) => (v == null ? "" : String(v).trim());

// Ek payload se saari lead-jaisi entries nikaalta hai (WhatsApp msg, IG/FB msg,
// Lead Ads). Jahan naam/number payload me mile wahi turant lead banti hai.
type Extracted = { source: BridgeSource; sourceId: string; name: string; mobile: string; notes?: string };
function extractLeads(body: any): Extracted[] {
  const out: Extracted[] = [];
  const entries = Array.isArray(body?.entry) ? body.entry : [];
  for (const entry of entries) {
    // WhatsApp Business: entry[].changes[].value.{contacts,messages}
    for (const ch of entry?.changes || []) {
      const val = ch?.value || {};
      const contacts = val.contacts || [];
      const messages = val.messages || [];
      // WhatsApp message → contact wa_id + profile name
      messages.forEach((m: any, i: number) => {
        const c = contacts[i] || contacts[0] || {};
        const name = str(c?.profile?.name);
        const mobile = str(m?.from || c?.wa_id);
        const text = str(m?.text?.body || m?.button?.text || m?.interactive?.list_reply?.title);
        if (name || mobile) {
          out.push({ source: "WhatsApp", sourceId: `wa_${str(m?.id) || mobile}`, name, mobile, notes: text });
        }
      });
      // Facebook Lead Ads → sirf leadgen_id aata hai (details ke liye token chahiye,
      // jo purane CRM ke paas hai). Yahan stub banate hain; poori lead purane CRM
      // ke API se pull-legacy delta le aata hai.
      if (val.leadgen_id) {
        out.push({
          source: "Meta Lead",
          sourceId: `lead_${str(val.leadgen_id)}`,
          name: "",
          mobile: "",
          notes: `Meta Lead Ad — form ${str(val.form_id)} (details purane CRM se sync).`,
        });
      }
    }
    // Instagram / Messenger DM: entry[].messaging[].{sender,message}
    for (const msg of entry?.messaging || []) {
      const senderId = str(msg?.sender?.id);
      const text = str(msg?.message?.text);
      if (senderId) {
        out.push({
          source: entry?.messaging ? "Instagram" : "Facebook",
          sourceId: `ig_${senderId}_${str(msg?.message?.mid) || ""}`,
          name: "",
          mobile: "",
          notes: text || "Instagram/Facebook DM",
        });
      }
    }
  }
  return out;
}

// ── POST: lead aayi ──
export async function POST(req: NextRequest) {
  const raw = await req.text();

  // 1) SABSE PEHLE purane CRM ko do — wo kabhi lead miss na kare.
  await forwardToOldCrm(raw, req.headers);

  // 2) Naye CRM me bhi save karo (jahan payload me contact ho).
  try {
    const body = JSON.parse(raw || "{}");
    const leads = extractLeads(body);
    for (const l of leads) {
      // Naam/number dono khaali (sirf leadgen_id/DM id) ho to bridge skip kar
      // dega; wo lead purane CRM se delta-sync me aa jaayegi.
      if (l.name || l.mobile) {
        await bridgeLead({ sourceId: l.sourceId, source: l.source, name: l.name, mobile: l.mobile, notes: l.notes });
      }
    }
  } catch {
    // Payload parse na ho to bhi Meta ko 200 dena hai.
  }

  // 3) Meta ko turant 200 (warna retry loop).
  return NextResponse.json({ ok: true });
}

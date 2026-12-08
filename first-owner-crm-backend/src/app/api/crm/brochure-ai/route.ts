import { NextRequest, NextResponse } from "next/server";
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/*
 * POST /api/crm/brochure-ai
 *
 * Employee ek hi box me sab likh deta hai — client ka naam, number, mail,
 * kya-kya dena hai, kitne paise — aur AI usse Brochure Studio ka poora form
 * bhar deta hai (wahi format, wahi fields). Website ke asli packages ka
 * catalog saath jaata hai taaki AI unhi me se services chune; jo cheez
 * catalog me nahi hai wo custom item ban jaati hai.
 *
 * Model: Google Gemini (AI Studio ki key free hai) — GEMINI_API_KEY.
 *
 * Body:  { text: string, packages: [{ id, name, desc, duration, loc, options:[{name,price}] }] }
 * Reply: { ok: true, form: {...} }
 */

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

// Gemini ko exactly yahi shape chahiye — BrochureStudio ka form isi par chalta hai.
const SCHEMA = {
  type: "OBJECT",
  properties: {
    clientName: { type: "STRING", description: "Client ka naam. Na mile to khali string." },
    clientCompany: { type: "STRING", description: "Company / business ka naam, warna khali." },
    clientMobile: { type: "STRING", description: "WhatsApp / mobile number, warna khali." },
    clientEmail: { type: "STRING", description: "Email, warna khali." },
    title: { type: "STRING", description: "Brochure ka title, jaise 'Website + Meta Ads Growth Plan'." },
    intro: { type: "STRING", description: "2-3 line ka intro jo cover ke neeche dikhega." },
    note: { type: "STRING", description: "Ek chhota personal note / closing line." },
    discountPercent: { type: "NUMBER", description: "Discount %, na bataya ho to 0." },
    summary: { type: "STRING", description: "Employee ke liye 1 line — kya banaya." },
    items: {
      type: "ARRAY",
      description: "Brochure me dikhne wali services.",
      items: {
        type: "OBJECT",
        properties: {
          packageId: { type: "STRING", description: "Catalog wale package ki id. Custom service ho to khali string." },
          name: { type: "STRING" },
          desc: { type: "STRING" },
          duration: { type: "STRING", description: "Jaise 'Monthly' / 'One-Time'. Pata na ho to khali." },
          loc: { type: "STRING", description: "Category / delivery mode. Pata na ho to khali." },
          options: {
            type: "ARRAY",
            description: "Is service ke tiers. Price rupees me number.",
            items: {
              type: "OBJECT",
              properties: {
                name: { type: "STRING" },
                price: { type: "NUMBER" },
              },
              required: ["name", "price"],
            },
          },
        },
        required: ["packageId", "name", "desc", "duration", "loc", "options"],
      },
    },
  },
  required: [
    "clientName", "clientCompany", "clientMobile", "clientEmail",
    "title", "intro", "note", "discountPercent", "items", "summary",
  ],
};

const SYSTEM = `Tum First Owner Tech (digital marketing + web development agency) ke brochure assistant ho.

Employee jo bhi likhe — bikhri hui, half Hindi half English, typo ke saath — usme se client ki details
aur delivery scope nikalo, aur brochure ka form bharo.

Rules:
- Services hamesha diye gaye CATALOG me se match karne ki koshish karo. Match mile to us package ki
  asli id, naam aur tier ke daam use karo. Employee ne alag price bola ho to employee ka price jeetega.
- Catalog me na ho aur employee ne bola ho, tab hi custom item banao (packageId khali).
- Jo employee ne nahi bola wo mat gharo — koi service, koi price invent mat karo.
- intro aur note client ko bolne wali bhasha me, simple English (thoda Hinglish chalega), marketing ki
  bakwaas nahi. Jo zarurat employee ne batayi wahi mirror karo.
- Price hamesha number me (rupees), bina comma bina symbol.
- Kuch na mile to us field ko khali string / 0 rakho.`;

export async function POST(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, bad("Please log in again.", 401));

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return withCors(
      req,
      bad("AI is not configured — GEMINI_API_KEY must be set on the server.", 503)
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return withCors(req, bad("bad json"));
  }

  const text = String(body?.text || "").trim();
  if (!text) return withCors(req, bad("Please enter the client details first."));
  if (text.length > 8000) return withCors(req, bad("Details are too long — please shorten them."));

  // Catalog chhota rakhte hain — poora cms_packages bhejna sirf tokens jalata hai.
  const catalog = (Array.isArray(body?.packages) ? body.packages : [])
    .slice(0, 60)
    .map((p: any) => ({
      id: String(p?.id || ""),
      name: String(p?.name || ""),
      desc: String(p?.desc || "").slice(0, 300),
      duration: String(p?.duration || ""),
      loc: String(p?.loc || ""),
      options: (Array.isArray(p?.options) ? p.options : []).slice(0, 12).map((o: any) => ({
        name: String(o?.name || ""),
        price: Number(o?.price) || 0,
      })),
    }));

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text:
                    `CATALOG (website ke asli packages):\n${JSON.stringify(catalog)}\n\n` +
                    `EMPLOYEE KI DETAILS:\n${text}`,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: SCHEMA,
          },
        }),
      }
    );

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `AI call fail (${res.status})`;
      console.error("brochure-ai gemini error:", msg);
      return withCors(req, bad(msg, 502));
    }

    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) return withCors(req, bad("AI could not build the form. Write the details clearly and try again.", 502));

    let form: any;
    try {
      form = JSON.parse(raw);
    } catch {
      return withCors(req, bad("Could not understand the AI response. Please try again.", 502));
    }

    return withCors(req, NextResponse.json({ ok: true, form }));
  } catch (err: any) {
    console.error("brochure-ai failed:", err);
    return withCors(req, bad(err?.message || "AI call failed.", 502));
  }
}

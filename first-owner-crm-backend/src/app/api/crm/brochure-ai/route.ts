import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { crmAuthed as authed, withCors, crmOptions } from "@/lib/crmAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/*
 * POST /api/crm/brochure-ai
 *
 * Employee ek hi box me sab likh deta hai — client ka naam, number, mail,
 * kya-kya dena hai, kitne paise — aur Claude usse Brochure Studio ka poora
 * form bhar deta hai (wahi format, wahi fields). Website ke asli packages
 * catalog ke saath bheje jaate hain taaki AI unhi me se services chune;
 * jo cheez catalog me nahi hai wo custom item ban jaati hai.
 *
 * Body:  { text: string, packages: [{ id, name, desc, duration, loc, options:[{name,price}] }] }
 * Reply: { ok: true, form: {...}, summary: string }
 */

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

// AI se exactly yahi shape chahiye — BrochureStudio ka form isi par chalta hai.
const BROCHURE_TOOL: Anthropic.Tool = {
  name: "build_brochure",
  description:
    "Employee ki likhi hui details se client brochure ka form bharo. Services catalog me se hi chuno jahan match ho.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      clientName: { type: "string", description: "Client ka naam. Na mile to khali string." },
      clientCompany: { type: "string", description: "Company / business ka naam, warna khali." },
      clientMobile: { type: "string", description: "WhatsApp / mobile number, warna khali." },
      clientEmail: { type: "string", description: "Email, warna khali." },
      title: { type: "string", description: "Brochure ka title, jaise 'Website + Meta Ads Growth Plan'." },
      intro: { type: "string", description: "2-3 line ka intro jo client ko cover ke neeche dikhega. Client ki zarurat ki baat karo." },
      note: { type: "string", description: "Ek personal note / closing line. Chhota rakho." },
      discountPercent: { type: "number", description: "Discount %, na bataya ho to 0." },
      items: {
        type: "array",
        description: "Brochure me dikhne wali services. Catalog se match kare to wahi packageId do.",
        items: {
          type: "object",
          properties: {
            packageId: { type: "string", description: "Catalog wale package ki id. Custom service ho to khali string." },
            name: { type: "string" },
            desc: { type: "string" },
            duration: { type: "string", description: "Jaise 'Monthly' / 'One-Time'. Pata na ho to khali." },
            loc: { type: "string", description: "Category / delivery mode. Pata na ho to khali." },
            options: {
              type: "array",
              description: "Is service ke tiers. Price rupees me number.",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  price: { type: "number" },
                },
                required: ["name", "price"],
                additionalProperties: false,
              },
            },
          },
          required: ["packageId", "name", "desc", "duration", "loc", "options"],
          additionalProperties: false,
        },
      },
      summary: { type: "string", description: "Employee ke liye 1 line — kya banaya aur kya khud check kar le." },
    },
    required: [
      "clientName", "clientCompany", "clientMobile", "clientEmail",
      "title", "intro", "note", "discountPercent", "items", "summary",
    ],
    additionalProperties: false,
  },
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
  bakwaas nahi. Jo client ki zarurat employee ne batayi wahi mirror karo.
- Price hamesha number me (rupees), bina comma bina symbol.
- Kuch na mile to us field ko khali string / 0 rakho.`;

export async function POST(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return withCors(
      req,
      bad("AI abhi set nahi hai — server par ANTHROPIC_API_KEY daalna baaki hai.", 503)
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return withCors(req, bad("bad json"));
  }

  const text = String(body?.text || "").trim();
  if (!text) return withCors(req, bad("Pehle client ki details likho."));
  if (text.length > 8000) return withCors(req, bad("Details bahut lambi hain — thoda chhota karo."));

  // Catalog chhota rakhte hain — poora cms_packages bhejna sirf token jalata hai.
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
    const client = new Anthropic({ apiKey: key });
    const res = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      system: SYSTEM,
      tools: [BROCHURE_TOOL],
      tool_choice: { type: "tool", name: "build_brochure" },
      messages: [
        {
          role: "user",
          content:
            `CATALOG (website ke asli packages):\n${JSON.stringify(catalog)}\n\n` +
            `EMPLOYEE KI DETAILS:\n${text}`,
        },
      ],
    });

    const call = res.content.find((b) => b.type === "tool_use");
    if (!call || call.type !== "tool_use") {
      return withCors(req, bad("AI se form nahi bana. Details thodi saaf likh kar dubara try karo.", 502));
    }

    return withCors(req, NextResponse.json({ ok: true, form: call.input }));
  } catch (err: any) {
    console.error("brochure-ai failed:", err);
    return withCors(req, bad(err?.message || "AI call fail ho gayi.", 502));
  }
}

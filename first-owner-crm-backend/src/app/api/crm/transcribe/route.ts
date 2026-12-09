import { NextRequest, NextResponse } from "next/server";
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/*
 * POST /api/crm/transcribe?lang=english|hindi|gujarati
 * Body: the raw recording from the browser (audio/webm, audio/ogg, audio/mp4, audio/wav).
 * Reply: { ok: true, text }
 *
 * Dictation button → Google Gemini (GEMINI_API_KEY, same key as Brochure AI).
 * The audio is only passed through to Gemini; it is never stored.
 */

const MODEL = process.env.GEMINI_STT_MODEL || "gemini-3.5-flash-lite";
const MAX_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB (~5 min of Opus is ~1 MB)

const SCRIPT: Record<string, string> = {
  english: "The speaker mostly uses English (Hindi or Gujarati words may be mixed in). Write everything in English / Roman letters.",
  hindi: "The speaker mostly uses Hindi (English words may be mixed in). Write the Hindi in Roman / English letters the way people type Hinglish on WhatsApp (for example: \"ek brahman ramanand ke ek\"), never in Devanagari. Keep English words, numbers, brand and place names as normally written.",
  gujarati: "The speaker mostly uses Gujarati (English or Hindi words may be mixed in). Write Gujarati in Gujarati script; keep English words, numbers, brand and place names as normally written.",
};

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

export async function POST(req: NextRequest) {
  if (!(await actorFromRequest(req))) return withCors(req, bad("Please log in again.", 401));

  const key = process.env.GEMINI_API_KEY;
  if (!key) return withCors(req, bad("Dictation is not configured: GEMINI_API_KEY must be set on the server.", 503));

  const mime = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!mime.startsWith("audio/")) return withCors(req, bad("Send the recording as audio."));
  const audio = Buffer.from(await req.arrayBuffer());
  if (audio.length < 1000) return withCors(req, bad("Nothing heard. Try again."));
  if (audio.length > MAX_BYTES) return withCors(req, bad("Recording is too long. Keep it under 5 minutes."));

  const lang = SCRIPT[String(req.nextUrl.searchParams.get("lang") || "")] ? String(req.nextUrl.searchParams.get("lang")) : "english";

  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            { inlineData: { mimeType: mime, data: audio.toString("base64") } },
            {
              text:
                "Transcribe this voice note from a sales employee exactly as spoken. " + SCRIPT[lang] +
                " Do not translate, summarise or add anything. Output only the transcript. If there is no speech, output nothing.",
            },
          ],
        }],
        generationConfig: { temperature: 0 },
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `Gemini error ${res.status}`;
      console.error("transcribe gemini error:", res.status, msg);
      if (res.status === 429) return withCors(req, bad("Too many dictations right now (free AI limit). Wait a minute and try again.", 429));
      return withCors(req, bad("Could not transcribe. Please try again.", 502));
    }
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || "").join("").replace(/\s+/g, " ").trim();
    return withCors(req, NextResponse.json({ ok: true, text }));
  } catch (err: any) {
    console.error("transcribe failed:", err);
    return withCors(req, bad("Could not reach the AI service. Please try again.", 502));
  }
}

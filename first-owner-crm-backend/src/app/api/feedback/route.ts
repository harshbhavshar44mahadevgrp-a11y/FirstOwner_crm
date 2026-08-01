import { NextRequest, NextResponse } from "next/server";
import { readAll, writeAll, genId } from "@/lib/db";
import { pushNotification } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * PUBLIC feedback API — project delivery ke baad client ko bheja jane wala feedback form.
 * No CRM key required (ye customer-facing hai, jaise project-registration).
 *
 *   GET                       → recent public 5★ reviews (website pe dikhane ke liye)
 *   POST { op:"submit", … }   → customer feedback + rating jama karta hai
 *
 * Har feedback CRM ke "Feedback & Reviews" section me aa jata hai. 4★+ ko
 * Google review ka nudge, kam rating ki turant admin ko notification 🔔.
 */

const COL = "crm_feedback";

// CORS — public form kisi bhi origin se aa sakta hai (registration jaisa)
function cors(res: NextResponse) {
  res.headers.set("Access-Control-Allow-Origin", "*");
  res.headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.headers.set("Access-Control-Allow-Headers", "Content-Type");
  return res;
}

export async function OPTIONS() {
  return cors(new NextResponse(null, { status: 204 }));
}

const s = (v: any) => String(v ?? "").trim();

export async function GET() {
  // Sirf 4★+ public reviews, latest 12 (website testimonials ke liye)
  const rows = readAll<any>(COL)
    .filter((r) => Number(r.rating) >= 4 && r.public !== false)
    .slice(0, 12)
    .map((r) => ({ name: r.name, rating: r.rating, comment: r.comment, project: r.project, date: r.createdAt }));
  return cors(NextResponse.json({ ok: true, reviews: rows }));
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json().catch(() => ({}));
    if (s(b?.op) !== "submit") return cors(NextResponse.json({ ok: false, error: "unknown op" }, { status: 400 }));

    const rating = Math.max(1, Math.min(5, Number(b?.rating) || 0));
    if (!rating) return cors(NextResponse.json({ ok: false, error: "Rating zaroori hai" }, { status: 400 }));

    const now = new Date().toISOString();
    const row = {
      id: genId("feedback_"),
      createdAt: now,
      updatedAt: now,
      name: s(b?.name) || "Anonymous",
      mobile: s(b?.mobile),
      project: s(b?.project),
      regNo: s(b?.regNo),
      rating,
      comment: s(b?.comment),
      wouldRecommend: !!b?.wouldRecommend,
      source: "public-form",
      status: "New",
    };
    const rows = readAll<any>(COL);
    writeAll(COL, [row, ...rows]);

    // Notification: kam rating = turant dhyaan, achhi rating = khushi
    try {
      const low = rating <= 3;
      pushNotification({
        title: low
          ? `⚠️ ${rating}★ feedback: ${row.name}`
          : `⭐ ${rating}★ feedback: ${row.name}`,
        desc: [row.project, row.comment].filter(Boolean).join(" · ").slice(0, 90) || "Feedback section me dekho",
        type: low ? "system" : "feedback",
        page: "feedback", forRole: "admin",
      });
    } catch {}

    // 4★+ ko Google review ka nudge dikhega (frontend response se decide karta hai)
    return cors(NextResponse.json({ ok: true, rating, askGoogleReview: rating >= 4 }));
  } catch {
    return cors(NextResponse.json({ ok: false, error: "Submit nahi ho paya" }, { status: 400 }));
  }
}

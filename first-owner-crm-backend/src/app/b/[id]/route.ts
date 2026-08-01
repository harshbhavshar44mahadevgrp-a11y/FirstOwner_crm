import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { readAll, writeAll } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * /b/<id> — brochure ka PUBLIC page. Yahi link client ko WhatsApp pe jata hai.
 *
 * Koi login nahi — jiske paas link hai wo dekh sakta hai (id random hai, guess
 * nahi hoti). Page wahi HTML dikhata hai jo employee ne CRM me banaya tha,
 * plus upar ek "Download PDF" bar.
 *
 * SECURITY — ye page public hai aur HTML humare apne CRM user ne banaya hai,
 * isliye do guard lagaye hain:
 *   1. CSP: script sirf nonce ke saath chalti hai. Store ki hui brochure HTML
 *      me agar galti se (ya jaan-boojh kar) koi <script> aa bhi jaye, browser
 *      use chalayega hi nahi. Sirf neeche wala toolbar script chalta hai.
 *   2. noindex — brochure me client ka naam aur pricing hoti hai, Google pe
 *      nahi aani chahiye.
 *
 * Toolbar builder ke chhode hue <!--FO_TOOLBAR--> marker pe inject hota hai —
 * fixed marker, isliye string surgery predictable rehti hai.
 */

const COL = "crm_brochures";
const MARKER = "<!--FO_TOOLBAR-->";

function notFound() {
  return new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Brochure not available</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;background:#f1f5f9;color:#0f172a}
.b{text-align:center;padding:40px;max-width:420px}h1{font-size:20px;margin:0 0 10px}p{color:#64748b;font-size:14px;line-height:1.6;margin:0}</style>
</head><body><div class="b"><h1>Ye brochure ab available nahi hai</h1>
<p>Link expire ho gaya hai ya brochure hata di gayi hai. Apne First Owner Tech contact person se naya link maang lijiye.</p>
</div></body></html>`,
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );
}

/* Upar chipki hui bar — brand strip + Download PDF (print dialog "Save as PDF"). */
function toolbar(nonce: string) {
  return `<div class="fo-bar" id="foBar">
  <span class="fo-bar-txt">First Owner Tech &middot; Service Brochure</span>
  <button type="button" id="foPdf" class="fo-bar-btn">&#11015; Download PDF</button>
</div>
<style>
  .fo-bar{position:sticky;top:0;z-index:99;display:flex;align-items:center;justify-content:space-between;gap:12px;
    padding:10px 18px;background:#1F3D5C;color:#fff;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;
    box-shadow:0 4px 18px rgba(15,23,42,.18)}
  .fo-bar-txt{font-size:12.5px;font-weight:700;letter-spacing:.2px;opacity:.92}
  .fo-bar-btn{border:0;cursor:pointer;background:#7EB2DB;color:#0f2233;font-weight:800;font-size:12.5px;
    padding:9px 16px;border-radius:10px;white-space:nowrap}
  .fo-bar-btn:hover{background:#9cc6e6}
  @media print{.fo-bar{display:none!important}}
</style>
<script nonce="${nonce}">
  document.getElementById('foPdf').addEventListener('click', function () { window.print(); });
</script>`;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const rows = readAll<any>(COL);
  const i = rows.findIndex((r) => String(r?.id) === String(id));
  if (i === -1 || !rows[i]?.html) return notFound();

  // View count — employee CRM me dekh sakta hai ki client ne brochure kholi ya nahi.
  // Ye best-effort hai; fail ho to page phir bhi dikhna chahiye.
  try {
    rows[i] = {
      ...rows[i],
      views: Number(rows[i].views || 0) + 1,
      lastViewedAt: new Date().toISOString(),
    };
    writeAll(COL, rows);
  } catch {}

  const nonce = crypto.randomBytes(16).toString("base64");
  const stored = String(rows[i].html);
  const html = stored.includes(MARKER)
    ? stored.replace(MARKER, toolbar(nonce))
    : stored.replace(/<body([^>]*)>/i, (m) => `${m}${toolbar(nonce)}`);

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": [
        "default-src 'none'",
        "img-src 'self' data: https:",
        "style-src 'unsafe-inline'",
        `script-src 'nonce-${nonce}'`,
        "font-src data:",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join("; "),
    },
  });
}

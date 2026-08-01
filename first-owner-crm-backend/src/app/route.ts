import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Root "/" — poora CRM (React app) yahin serve hota hai. EK SERVER:
 * frontend `npm run build` se public/crm-static/index.html me build hota hai,
 * aur ye route usi HTML ko serve karta hai. Assets /crm-static/... se aate hain
 * (Next.js public folder). API /api/... isi server pe. Sab port 4000 pe.
 */
export async function GET() {
  const file = path.join(process.cwd(), "public", "crm-static", "index.html");
  try {
    const html = fs.readFileSync(file, "utf8");
    return new NextResponse(html, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch {
    // Build abhi nahi hua — friendly message.
    return new NextResponse(
      `<!doctype html><html><head><meta charset="utf-8"><title>First Owner CRM</title>
      <style>body{font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a}
      .box{text-align:center;max-width:460px;padding:32px}code{background:#e2e8f0;padding:2px 8px;border-radius:6px;font-size:14px}</style></head>
      <body><div class="box">
      <h1>⚙️ CRM build nahi mila</h1>
      <p>Ek server chalane ke liye pehle frontend build karo:</p>
      <p><code>npm run build</code> phir <code>npm start</code></p>
      <p style="color:#64748b;font-size:13px">Root folder se — <code>D:\\website\\First Owner CRM</code></p>
      </div></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }
}

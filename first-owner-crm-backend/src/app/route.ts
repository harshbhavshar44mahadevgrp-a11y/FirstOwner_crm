import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Root "/" — poora CRM (React app) yahin serve hota hai. EK SERVER.
 * Vercel deployment trigger.
 */
export async function GET() {
  // Server backend folder se bhi chalta hai aur repo root se bhi (`npx next
  // start` root pe), isliye dono jagah dekh lete hain — warna cwd galat hone
  // par build hone ke bawajood "build nahi mila" dikhta tha.
  const roots = [process.cwd(), path.join(process.cwd(), "first-owner-crm-backend")];
  const file = roots
    .map((r) => path.join(r, "public", "crm-static", "index.html"))
    .find((p) => fs.existsSync(p));
  try {
    const html = fs.readFileSync(file!, "utf8");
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
      <h1>⚙️ CRM build not found</h1>
      <p>To run a single server, build the frontend first:</p>
      <p><code>npm run build</code> then <code>npm start</code></p>
      <p style="color:#64748b;font-size:13px">From the root folder —<code>${process.cwd().replace(/[\\/]first-owner-crm-backend$/, "")}</code></p>
      </div></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }
}

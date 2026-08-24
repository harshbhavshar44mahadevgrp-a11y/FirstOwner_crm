// ─────────────────────────────────────────────────────────────────────────────
// clientIp.ts — request bhejne wale ka IP  (SERVER ONLY)
//
// Ye sirf LOGIN HISTORY ke liye hai — "kaun, kab, kahan se aaya" ka record.
// Isse koi login roka nahi jaata.
//
// Pehle yahi kaam officeNetwork.ts karta tha, jo IP ke hisaab se login block
// karta tha. Wo poora system hata diya gaya hai (ab har network se login hota
// hai), par history me IP rehna useful hai — isliye itna hissa bacha liya.
// ─────────────────────────────────────────────────────────────────────────────
import type { NextRequest } from "next/server";

// "::ffff:1.2.3.4" → "1.2.3.4", "[::1]:443" → "::1", "1.2.3.4:5678" → "1.2.3.4"
export function normalizeIp(raw: unknown): string {
  let ip = String(raw ?? "").trim();
  if (!ip) return "";
  if (ip.startsWith('"')) ip = ip.replace(/"/g, "").trim();
  if (ip.startsWith("[")) {
    const end = ip.indexOf("]");
    ip = end > 0 ? ip.slice(1, end) : ip.slice(1);
  } else if (ip.includes(".") && (ip.match(/:/g) || []).length === 1) {
    ip = ip.split(":")[0];                       // IPv4 with port
  }
  if (/^::ffff:/i.test(ip)) ip = ip.slice(7);    // IPv4-mapped IPv6
  ip = ip.split("%")[0];                         // fe80::1%eth0 → fe80::1
  return ip.toLowerCase();
}

export function getClientIp(req: NextRequest): string {
  const h = req.headers;

  // Cloudflare / Vercel / Nginx — sabse bharosemand pehle.
  const cf = h.get("cf-connecting-ip");
  if (cf) return normalizeIp(cf);

  const xff = h.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0];
    if (first?.trim()) return normalizeIp(first);
  }

  const real = h.get("x-real-ip");
  if (real) return normalizeIp(real);

  const fwd = h.get("forwarded");                // RFC 7239 → for=1.2.3.4
  if (fwd) {
    const m = /for=("?\[?)([^;,"\]]+)/i.exec(fwd);
    if (m?.[2]) return normalizeIp(m[2]);
  }

  // Direct connection fallback (Next runtime har jagah expose nahi karta).
  const anyReq = req as any;
  return normalizeIp(anyReq?.ip || anyReq?.socket?.remoteAddress || "");
}

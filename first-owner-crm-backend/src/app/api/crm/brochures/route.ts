import { NextRequest, NextResponse } from "next/server";
import { readAll, writeAll, genId } from "@/lib/db";
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * /api/crm/brochures — Brochure Studio ka backend.
 *
 * Employee CRM me brochure banata hai (kaunsi services, kaunse packages, client
 * ka naam, offer, note). Frontend poora brochure HTML render karke yahan bhejta
 * hai — server usi HTML ko jaisa ka taisa store karta hai.
 *
 * Ek hi HTML store karne ka fayda: CRM ka preview, print/PDF aur client ka
 * public page — teeno BILKUL same dikhte hain. Layout ka code do jagah
 * duplicate nahi hota, isliye design badlo to sab jagah ek saath badalta hai.
 *
 *   GET                  → apni/sabki brochures ki list (HTML ke bina — halka)
 *   GET  ?id=..&full=1   → ek brochure poora (HTML ke saath)
 *   POST { data }        → nayi brochure save → { id, url }
 *   PATCH { id, data }   → brochure update (link wahi rehta hai)
 *   DELETE ?id=..        → brochure hatao (link band ho jata hai)
 *
 * Public page /b/<id> bina auth ke ye row padhta hai — isliye HTML me kabhi
 * internal/CRM data mat bhejna, sirf wahi jo client ko dikhna chahiye.
 */

const COL = "crm_brochures";

const str = (v: any) => (v === null || v === undefined ? "" : String(v).trim());
const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const arr = (v: any) => (Array.isArray(v) ? v : []);

/* Brochure ka HTML bada ho sakta hai (inline logo + styles). 2 MB se aage
   kuch bhi galat hai — reject kar dete hain taaki data file na phoole. */
const MAX_HTML = 2_000_000;

/* List me HTML nahi bhejte — 50 brochures ka response warna MBs ka ho jata. */
function summary(r: any) {
  const { html, ...rest } = r || {};
  return { ...rest, hasHtml: !!html, sizeKb: Math.round((html?.length || 0) / 1024) };
}

/* Client ko dikhne wala share link. Request se hi origin lete hain, isliye
   localhost, staging aur live — teeno pe sahi URL banta hai. */
function shareUrl(req: NextRequest, id: string) {
  const base = process.env.PUBLIC_BASE_URL || req.nextUrl.origin;
  return `${base.replace(/\/+$/, "")}/b/${id}`;
}

/* Sirf allowed fields save karo — public page ka shape kabhi kharab na ho. */
function cleanInput(data: any) {
  const out: any = {};
  const S = [
    "title", "clientName", "clientMobile", "clientCompany",
    "intro", "note", "validUntil", "theme",
    "preparedBy", "preparedByRole", "preparedByPhone", "preparedByEmail",
  ];
  S.forEach((k) => { if (data[k] !== undefined) out[k] = str(data[k]); });
  if (data.discountPercent !== undefined) out.discountPercent = num(data.discountPercent);
  if (data.hidePrices !== undefined) out.hidePrices = !!data.hidePrices;
  if (data.showGst !== undefined) out.showGst = !!data.showGst;
  // items = [{ packageId, name, desc, duration, loc, options:[{name,price}] }]
  if (data.items !== undefined) {
    out.items = arr(data.items).map((it: any) => ({
      packageId: str(it.packageId),
      name: str(it.name),
      desc: str(it.desc),
      duration: str(it.duration),
      loc: str(it.loc),
      options: arr(it.options)
        .map((o: any) => ({ name: str(o.name), price: num(o.price), highlight: !!o.highlight }))
        .filter((o: any) => o.name),
    })).filter((it: any) => it.name);
  }
  if (data.html !== undefined) {
    const html = String(data.html);
    if (html.length > MAX_HTML) throw new Error("Brochure is too large — remove some services.");
    out.html = html;
  }
  return out;
}

export async function GET(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, NextResponse.json({ ok: false, error: "Please log in again." }, { status: 401 }));
  const rows = readAll<any>(COL);
  const id = str(req.nextUrl.searchParams.get("id"));

  if (id) {
    const row = rows.find((r) => String(r.id) === id);
    if (!row) return withCors(req, NextResponse.json({ ok: false, error: "Brochure not found" }, { status: 404 }));
    const full = req.nextUrl.searchParams.get("full") === "1";
    return withCors(req, NextResponse.json({
      ok: true,
      brochure: full ? row : summary(row),
      url: shareUrl(req, row.id),
    }));
  }

  // Employee sirf apni brochures dekhe — ?by=<name>. Admin bina filter ke sab.
  const by = str(req.nextUrl.searchParams.get("by"));
  const list = (by ? rows.filter((r) => str(r.preparedBy) === by) : rows).map((r) => ({
    ...summary(r),
    url: shareUrl(req, r.id),
  }));
  return withCors(req, NextResponse.json({ ok: true, brochures: list }));
}

export async function POST(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, NextResponse.json({ ok: false, error: "Please log in again." }, { status: 401 }));
  try {
    const body = await req.json();
    const data = cleanInput(body?.data ?? body);
    if (!data.html) return withCors(req, NextResponse.json({ ok: false, error: "Brochure content is empty" }, { status: 400 }));

    const rows = readAll<any>(COL);
    const now = new Date().toISOString();
    const row = {
      ...data,
      id: genId("br_"),
      views: 0,          // client ne kitni baar kholi
      lastViewedAt: "",
      createdAt: now,
      updatedAt: now,
    };
    writeAll(COL, [row, ...rows]);
    return withCors(req, NextResponse.json({ ok: true, id: row.id, url: shareUrl(req, row.id), brochure: summary(row) }));
  } catch (e: any) {
    return withCors(req, NextResponse.json({ ok: false, error: e?.message || "bad request" }, { status: 400 }));
  }
}

export async function PATCH(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, NextResponse.json({ ok: false, error: "Please log in again." }, { status: 401 }));
  try {
    const body = await req.json();
    const id = str(body?.id);
    const data = cleanInput(body?.data ?? {});
    const rows = readAll<any>(COL);
    const i = rows.findIndex((r) => String(r.id) === id);
    if (i === -1) return withCors(req, NextResponse.json({ ok: false, error: "Brochure not found" }, { status: 404 }));
    rows[i] = { ...rows[i], ...data, updatedAt: new Date().toISOString() };
    writeAll(COL, rows);
    // Link nahi badalta — client ke paas jo URL gaya hai wo naya content dikhayega.
    return withCors(req, NextResponse.json({ ok: true, id, url: shareUrl(req, id), brochure: summary(rows[i]) }));
  } catch (e: any) {
    return withCors(req, NextResponse.json({ ok: false, error: e?.message || "bad request" }, { status: 400 }));
  }
}

export async function DELETE(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, NextResponse.json({ ok: false, error: "Please log in again." }, { status: 401 }));
  const id = str(req.nextUrl.searchParams.get("id"));
  const rows = readAll<any>(COL);
  const next = rows.filter((r) => String(r.id) !== id);
  if (next.length === rows.length) return withCors(req, NextResponse.json({ ok: false, error: "Brochure not found" }, { status: 404 }));
  writeAll(COL, next, rows);
  return withCors(req, NextResponse.json({ ok: true }));
}

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

import { NextRequest, NextResponse } from "next/server";
import { readAll, writeAll, genId } from "@/lib/db";
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * /api/crm/packages — website ke ASLI service packages (cms_packages) ka full editor.
 *
 * Ye wahi collection hai jo public inquiry form (/services/register) dikhata
 * hai. Super-admin yahan se service add/edit/hide kar sakta hai — delivery modes,
 * package options (price), monthly slots, next available date, aur active/hide.
 * Sab kuch real-time public form me reflect hota hai.
 *
 *   GET                → saare packages (editor + public dono ke liye)
 *   POST   { data }    → naya package
 *   PATCH  { id, data }→ package edit
 *   DELETE ?id=..      → package hatao
 *
 * Slot availability yahan store nahi hoti — wo LIVE nikalti hai (total slots −
 * running inquiries), isliye nayi inquiry aate hi apne aap kam ho jaati hai.
 */

const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const str = (v: any) => (v === null || v === undefined ? "" : String(v).trim());
const arr = (v: any) => (Array.isArray(v) ? v : []);

// Package ke stored delivery modes / options; agar admin ne set nahi kiye to
// purani inquiries se seekh lete hain (taaki purani services bhi chalti rahein).
function derivedFromInquiries(name: string, inquiries: any[]) {
  const opts = new Map<string, { name: string; price: number }>();
  const modes = new Set<string>();
  for (const b of inquiries) {
    if (str(b?.service) !== name) continue;
    const opt = str(b?.package);
    if (opt) {
      const prev = opts.get(opt);
      const price = num(b.amount);
      opts.set(opt, prev ? { name: opt, price: Math.max(prev.price, price) } : { name: opt, price });
    }
    const mode = str(b?.deliveryMode);
    if (mode) modes.add(mode);
  }
  return { options: [...opts.values()], deliveryModes: [...modes] };
}

// Is service ke ab tak kitne slots le liye gaye (rejected/deleted chhod kar).
function takenSlots(name: string, inquiries: any[]) {
  return inquiries.filter((b) => str(b?.service) === name && !/reject|delete/i.test(str(b?.status))).length;
}

function shape(p: any, inquiries: any[]) {
  const name = str(p.name);
  const derived = derivedFromInquiries(name, inquiries);
  const seatsTotal = num(p.seats);
  const seatsBooked = takenSlots(name, inquiries);
  return {
    id: p.id,
    name,
    price: num(p.price),
    duration: str(p.duration),
    loc: str(p.loc),
    desc: str(p.desc),
    img: str(p.img),
    video: str(p.video),
    departDate: str(p.departDate),
    // Editable arrays — admin ne set kiya to wahi, warna purani inquiries se
    deliveryModes: arr(p.deliveryModes).length ? arr(p.deliveryModes).map(str).filter(Boolean) : derived.deliveryModes,
    departures: arr(p.departures).map(str).filter(Boolean),
    options: arr(p.packageOptions).length
      ? arr(p.packageOptions).map((o: any) => ({ name: str(o.name), price: num(o.price ?? o.adult) }))
      : derived.options,
    seatsTotal,
    seatsBooked,
    seatsLeft: seatsTotal > 0 ? Math.max(0, seatsTotal - seatsBooked) : null, // null = unlimited/not set
    active: p.active !== false, // default true
  };
}

export async function GET(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, NextResponse.json({ ok: false, error: "Please log in again." }, { status: 401 }));
  const inquiries = readAll<any>("crm_customer_registrations");
  const packages = readAll<any>("cms_packages")
    .filter((p) => str(p?.name))
    .map((p) => shape(p, inquiries));
  return withCors(req, NextResponse.json({ ok: true, packages, names: packages.map((p) => p.name) }));
}

// Sirf editable/allowed fields save karo (public shape kabhi kharab na ho).
function cleanInput(data: any) {
  const out: any = {};
  const S = ["name", "price", "duration", "loc", "desc", "img", "video", "departDate", "category"];
  S.forEach((k) => { if (data[k] !== undefined) out[k] = k === "price" ? num(data[k]) : str(data[k]); });
  if (data.seats !== undefined) out.seats = num(data.seats);
  if (data.active !== undefined) out.active = !!data.active;
  if (data.deliveryModes !== undefined) out.deliveryModes = arr(data.deliveryModes).map(str).filter(Boolean);
  if (data.departures !== undefined) out.departures = arr(data.departures).map(str).filter(Boolean);
  if (data.packageOptions !== undefined) {
    out.packageOptions = arr(data.packageOptions)
      .map((o: any) => ({ name: str(o.name), price: num(o.price ?? o.adult) }))
      .filter((o: any) => o.name);
  }
  return out;
}

export async function POST(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, NextResponse.json({ ok: false, error: "Please log in again." }, { status: 401 }));
  try {
    const body = await req.json();
    const data = cleanInput(body?.data ?? body);
    if (!data.name) return withCors(req, NextResponse.json({ ok: false, error: "Service name is required" }, { status: 400 }));
    const rows = readAll<any>("cms_packages");
    const now = new Date().toISOString();
    const row = { ...data, active: data.active ?? true, id: genId("pkg_"), createdAt: now, updatedAt: now };
    writeAll("cms_packages", [row, ...rows]);
    const inquiries = readAll<any>("crm_customer_registrations");
    return withCors(req, NextResponse.json({ ok: true, package: shape(row, inquiries) }));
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
    const rows = readAll<any>("cms_packages");
    const i = rows.findIndex((r) => String(r.id) === id);
    if (i === -1) return withCors(req, NextResponse.json({ ok: false, error: "Service not found" }, { status: 404 }));
    rows[i] = { ...rows[i], ...data, updatedAt: new Date().toISOString() };
    writeAll("cms_packages", rows);
    const inquiries = readAll<any>("crm_customer_registrations");
    return withCors(req, NextResponse.json({ ok: true, package: shape(rows[i], inquiries) }));
  } catch (e: any) {
    return withCors(req, NextResponse.json({ ok: false, error: e?.message || "bad request" }, { status: 400 }));
  }
}

export async function DELETE(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, NextResponse.json({ ok: false, error: "Please log in again." }, { status: 401 }));
  const id = str(req.nextUrl.searchParams.get("id"));
  const rows = readAll<any>("cms_packages");
  const next = rows.filter((r) => String(r.id) !== id);
  if (next.length === rows.length) return withCors(req, NextResponse.json({ ok: false, error: "Service not found" }, { status: 404 }));
  writeAll("cms_packages", next, rows);
  return withCors(req, NextResponse.json({ ok: true }));
}

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

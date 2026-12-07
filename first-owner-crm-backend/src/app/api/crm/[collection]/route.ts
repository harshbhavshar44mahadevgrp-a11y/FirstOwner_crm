import { NextRequest, NextResponse } from "next/server";
import {
  isCrmCollection, listRowsAsync, getRowAsync, createRow, updateRow, deleteRow, seedRowsAsync,
  type CrmCollection,
} from "@/lib/crmStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Generic CRM data API — one route serves every CRM section.
 *
 *   GET    /api/crm/leads                → list all
 *   GET    /api/crm/leads?assignedTo=3   → list filtered by exact field match
 *   GET    /api/crm/leads?id=abc         → one row
 *   POST   /api/crm/leads   { data }     → create
 *   POST   /api/crm/leads   { op:"seed", rows }  → first-run import of demo data
 *   PATCH  /api/crm/leads   { id, data } → update
 *   DELETE /api/crm/leads?id=abc         → delete
 *
 * Auth: shared secret in "x-crm-key" + same-origin check (the CRM is a static
 * browser app, so its key is not truly secret — the origin check is what stops
 * the key being replayed from elsewhere).
 */
import { crmAuthed as authed, withCors, crmOptions } from "@/lib/crmAuth";
import { ensureDailyBackup } from "@/lib/backup";
import { notifyOnCreate, notifyOnUpdate, ensureFollowupDigest, ensureOwnerDigest } from "@/lib/notify";
import { sweepShifts } from "@/lib/workShift";
import { applyDailyTaskRules } from "@/lib/dailyTaskRules";

// Browser preflight (sent because we use the custom x-crm-key header).
export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

// Resolve + validate the :collection segment.
async function resolve(ctx: { params: Promise<{ collection: string }> }): Promise<CrmCollection | null> {
  const { collection } = await ctx.params;
  return isCrmCollection(collection) ? collection : null;
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ collection: string }> }) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));
  const col = await resolve(ctx);
  if (!col) return withCors(req, bad("unknown collection", 404));

  // Din ka pehla request → aaj ka backup ban jata hai (cheap check ke baad no-op)
  try { ensureDailyBackup(); } catch {}
  // Notifications khulte hi (Topbar har ~45s poll karta hai) us din ka
  // follow-up digest + owner ka kal-ka-business summary ban jata hai.
  if (col === "notifications") {
    try { ensureFollowupDigest(); } catch {}
    try { ensureOwnerDigest(); } catch {}
  }
  // Sales shift clock (6 PM auto close, inactivity email, admin alerts), max once a minute.
  if (col === "notifications" || col === "work_sessions") {
    await sweepShifts().catch((e) => console.error("work: sweep fail", e));
  }

  const sp = req.nextUrl.searchParams;
  const id = sp.get("id");
  if (id) {
    const row = await getRowAsync(col, id);
    return withCors(req, row ? NextResponse.json({ ok: true, row }) : bad("not found", 404));
  }
  // Every other query param becomes an exact-match filter.
  const filter: Record<string, any> = {};
  sp.forEach((v, k) => { if (k !== "id") filter[k] = v; });
  return withCors(req, NextResponse.json({ ok: true, rows: await listRowsAsync(col, filter) }));
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ collection: string }> }) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));
  const col = await resolve(ctx);
  if (!col) return withCors(req, bad("unknown collection", 404));

  try {
    const body = await req.json();

    // First-run import: push the CRM's built-in demo rows onto the server once.
    if (body?.op === "seed") {
      const rows = Array.isArray(body?.rows) ? body.rows : [];
      // Never clobber real data — seeding only fills an empty collection.
      const existing = await listRowsAsync(col);
      if (existing.length > 0) {
        return withCors(req, NextResponse.json({ ok: true, seeded: false, rows: existing }));
      }
      return withCors(req, NextResponse.json({ ok: true, seeded: true, rows: await seedRowsAsync(col, rows) }));
    }

    const data = body?.data ?? body;
    if (!data || typeof data !== "object") return withCors(req, bad("no data"));

    /*
     * Ek hi bahar ki cheez = ek hi row. Meta se leads import karte waqt
     * duplicate ban jaate the: client apni purani list se check karta tha,
     * aur do import saath me chal jayein (double click / do tab) to dono ko
     * wahi purani list dikhti thi aur dono lead bana dete the.
     *
     * Ab check SERVER par hai. Row par metaLeadId (ya sourceId) ho aur wo
     * pehle se maujood ho, to nayi row banti hi nahi — purani hi wapas jaati
     * hai. Client kitni baar bhi bheje, lead ek hi rahegi.
     */
    for (const key of ["metaLeadId", "sourceId"] as const) {
      const val = String((data as any)[key] ?? "").trim();
      if (!val) continue;
      const dup = (await listRowsAsync(col)).find(
        (r: any) => String(r?.[key] ?? "").trim() === val,
      );
      if (dup) return withCors(req, NextResponse.json({ ok: true, row: dup, duplicate: true }));
    }

    const row = await createRow(col, col === "daily_tasks" ? applyDailyTaskRules(undefined, data) : data);
    // Important sections pe in-app notification (notify.ts decide karta hai
    // kaunse collection pe kya banti hai — baaki no-op).
    if (col !== "notifications") { try { notifyOnCreate(col, row); } catch {} }
    try { ensureDailyBackup(); } catch {}
    return withCors(req, NextResponse.json({ ok: true, row }));
  } catch {
    return withCors(req, bad("bad request"));
  }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ collection: string }> }) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));
  const col = await resolve(ctx);
  if (!col) return withCors(req, bad("unknown collection", 404));

  try {
    const body = await req.json();
    const id = String(body?.id || "");
    if (!id) return withCors(req, bad("id required"));
    // Daily task submit hone ka time SERVER stamp karta hai — client apna clock
    // badal kar late kaam ko "On Time" nahi dikha sakta.
    const patch = col === "daily_tasks"
      ? applyDailyTaskRules(await getRowAsync(col, id), body?.data ?? {})
      : (body?.data ?? {});
    const row = await updateRow(col, id, patch);
    // Approve/Reject hone par request karne wale ko khabar milti hai.
    if (row && col !== "notifications") { try { notifyOnUpdate(col, row, patch); } catch {} }
    return withCors(req, row ? NextResponse.json({ ok: true, row }) : bad("not found", 404));
  } catch {
    return withCors(req, bad("bad request"));
  }
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ collection: string }> }) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));
  const col = await resolve(ctx);
  if (!col) return withCors(req, bad("unknown collection", 404));

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) return withCors(req, bad("id required"));
  // Kisne delete kiya — Recycle Bin me dikhne ke liye (frontend header bhejta hai)
  const deletedBy = req.headers.get("x-crm-user") || "";
  return withCors(req, (await deleteRow(col, id, deletedBy))
    ? NextResponse.json({ ok: true })
    : bad("not found", 404));
}

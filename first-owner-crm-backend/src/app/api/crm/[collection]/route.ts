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
 *   GET    /api/crm/leads                → list (filtered to what the caller may see)
 *   GET    /api/crm/leads?assignedTo=3   → list filtered by exact field match
 *   GET    /api/crm/leads?id=abc         → one row
 *   POST   /api/crm/leads   { data }     → create
 *   POST   /api/crm/leads   { op:"seed", rows }  → first-run import (super admin)
 *   PATCH  /api/crm/leads   { id, data } → update
 *   DELETE /api/crm/leads?id=abc         → delete
 *
 * Auth: the login session identifies the caller (lib/crmAuth.ts). What they may
 * read or change is decided per collection in lib/crmPolicy.ts; business rules
 * (leave approval, validation, server time stamps) in lib/crmRules.ts.
 */
import { actorFromRequest, withCors, crmOptions, type Actor } from "@/lib/crmAuth";
import { readFilter, sanitize, canRead, canCreate, canUpdate, canDelete } from "@/lib/crmPolicy";
import { beforeCreate, beforeUpdate, afterUpdate, afterDelete, RuleError, sweepLeadImports } from "@/lib/crmRules";
import { readAllAsync } from "@/lib/db";
import { isMetaAdsPerson } from "@/lib/people";
import { ensureDailyBackup } from "@/lib/backup";
import { notifyOnCreate, notifyOnUpdate, ensureFollowupDigest } from "@/lib/notify";
import { sweepShifts } from "@/lib/workShift";

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

async function resolve(ctx: { params: Promise<{ collection: string }> }): Promise<CrmCollection | null> {
  const { collection } = await ctx.params;
  return isCrmCollection(collection) ? collection : null;
}

/** Caller, with their display name (needed to match name-keyed rows). */
async function who(req: NextRequest, col?: CrmCollection): Promise<Actor | null> {
  const a = await actorFromRequest(req);
  if (!a) return null;
  if (a.id && !a.name) {
    const u = (await readAllAsync<any>("crm_users")).find((x) => String(x.id) === a.id);
    if (u) { a.name = String(u.name || ""); a.username = String(u.username || a.username); }
  }
  // MetaAds employees run the Meta Ads Center, so its data is theirs to use
  // like an admin's (the Meta login token itself stays admin-only).
  if (a.role === "employee" && col && META_COLS.has(col) && await isMetaAdsPerson(a)) return { ...a, role: "admin" };
  return a;
}
const META_COLS = new Set<CrmCollection>(["meta_campaigns", "meta_spend", "marketing_spend"]);

const onError = (e: any) =>
  e instanceof RuleError ? bad(e.message, e.status) : bad(e?.message || "bad request", 400);

export async function GET(req: NextRequest, ctx: { params: Promise<{ collection: string }> }) {
  const col = await resolve(ctx);
  if (!col) return withCors(req, bad("unknown collection", 404));
  const actor = await who(req, col);
  if (!actor) return withCors(req, bad("Please log in again.", 401));
  const perm = canRead(actor, col);
  if (!perm.ok) return withCors(req, bad(perm.error, perm.status));

  try { ensureDailyBackup(); } catch {}
  if (col === "notifications") {
    await ensureFollowupDigest().catch((e) => console.error("notify: digest fail", e));
  }
  // Expired lead imports go on the first read after 7 days (notifications are polled by everyone).
  if (col === "lead_imports" || col === "notifications") {
    await sweepLeadImports(col === "lead_imports").catch((e) => console.error("lead imports: sweep fail", e));
  }
  if (col === "notifications" || col === "work_sessions") {
    await sweepShifts().catch((e) => console.error("work: sweep fail", e));
  }

  const sp = req.nextUrl.searchParams;
  const id = sp.get("id");
  if (id) {
    const row = await getRowAsync(col, id);
    if (!row || !readFilter(actor, col, [row]).length) return withCors(req, bad("not found", 404));
    return withCors(req, NextResponse.json({ ok: true, row: sanitize(actor, col, row) }));
  }
  const filter: Record<string, any> = {};
  sp.forEach((v, k) => { if (k !== "id") filter[k] = v; });
  const rows = readFilter(actor, col, await listRowsAsync(col, filter)).map((r) => sanitize(actor, col, r));
  return withCors(req, NextResponse.json({ ok: true, rows }));
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ collection: string }> }) {
  const col = await resolve(ctx);
  if (!col) return withCors(req, bad("unknown collection", 404));
  const actor = await who(req, col);
  if (!actor) return withCors(req, bad("Please log in again.", 401));

  try {
    const body = await req.json();

    if (body?.op === "seed") {
      if (actor.role !== "super-admin") return withCors(req, bad("Only the super admin can seed data.", 403));
      const rows = Array.isArray(body?.rows) ? body.rows : [];
      const existing = await listRowsAsync(col);
      if (existing.length > 0) return withCors(req, NextResponse.json({ ok: true, seeded: false, rows: existing }));
      return withCors(req, NextResponse.json({ ok: true, seeded: true, rows: await seedRowsAsync(col, rows) }));
    }

    const raw = body?.data ?? body;
    if (!raw || typeof raw !== "object") return withCors(req, bad("no data"));
    // "Create" never overwrites: a client-supplied id that already exists is rejected.
    if (raw.id && (await getRowAsync(col, String(raw.id)))) return withCors(req, bad("A record with this id already exists.", 409));

    const perm = canCreate(actor, col, raw);
    if (!perm.ok) return withCors(req, bad(perm.error, perm.status));

    // One external thing = one row (Meta lead imports, shift sources…).
    for (const key of ["metaLeadId", "sourceId"] as const) {
      const val = String((perm.data as any)[key] ?? "").trim();
      if (!val) continue;
      const dup = (await listRowsAsync(col)).find((r: any) => String(r?.[key] ?? "").trim() === val);
      if (dup) return withCors(req, NextResponse.json({ ok: true, row: sanitize(actor, col, dup), duplicate: true }));
    }

    const prepared = await beforeCreate(actor, col, perm.data);
    if (prepared.existing) return withCors(req, NextResponse.json({ ok: true, row: prepared.existing, duplicate: true }));
    const row = await createRow(col, prepared.data);
    if (col !== "notifications") { try { notifyOnCreate(col, row); } catch {} }
    try { ensureDailyBackup(); } catch {}
    return withCors(req, NextResponse.json({ ok: true, row: sanitize(actor, col, row) }));
  } catch (e: any) {
    return withCors(req, onError(e));
  }
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ collection: string }> }) {
  const col = await resolve(ctx);
  if (!col) return withCors(req, bad("unknown collection", 404));
  const actor = await who(req, col);
  if (!actor) return withCors(req, bad("Please log in again.", 401));

  try {
    const body = await req.json();
    const id = String(body?.id || "");
    if (!id) return withCors(req, bad("id required"));
    const existing = await getRowAsync(col, id);
    if (!existing) return withCors(req, bad("not found", 404));

    const perm = canUpdate(actor, col, existing, body?.data ?? {});
    if (!perm.ok) return withCors(req, bad(perm.error, perm.status));

    const patch = await beforeUpdate(actor, col, existing, perm.data ?? {});
    const row = await updateRow(col, id, patch);
    if (!row) return withCors(req, bad("not found", 404));
    try { await afterUpdate(actor, col, existing, row); } catch (e) { console.error("rules: afterUpdate", e); }
    if (col !== "notifications") { try { notifyOnUpdate(col, row, patch); } catch {} }
    return withCors(req, NextResponse.json({ ok: true, row: sanitize(actor, col, row) }));
  } catch (e: any) {
    return withCors(req, onError(e));
  }
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ collection: string }> }) {
  const col = await resolve(ctx);
  if (!col) return withCors(req, bad("unknown collection", 404));
  const actor = await who(req, col);
  if (!actor) return withCors(req, bad("Please log in again.", 401));

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) return withCors(req, bad("id required"));
  const existing = await getRowAsync(col, id);
  if (!existing) return withCors(req, bad("not found", 404));
  const perm = canDelete(actor, col, existing);
  if (!perm.ok) return withCors(req, bad(perm.error, perm.status));

  const ok = await deleteRow(col, id, actor.name || actor.username || req.headers.get("x-crm-user") || "");
  if (ok) { try { await afterDelete(actor, col, existing); } catch (e) { console.error("rules: afterDelete", e); } }
  return withCors(req, ok ? NextResponse.json({ ok: true }) : bad("not found", 404));
}

import { NextRequest, NextResponse } from "next/server";
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";
import { readAllAsync, writeAllAsync } from "@/lib/db";
import { isCrmCollection, restoreRow } from "@/lib/crmStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Recycle Bin API — soft-deleted rows.
 *
 *   GET  /api/crm/trash                     → { ok, items: [...] }  (30 din se naye)
 *   POST /api/crm/trash { op:"restore", id }→ row wapas apni collection me
 *   POST /api/crm/trash { op:"purge", id }  → ek entry hamesha ke liye delete
 *   POST /api/crm/trash { op:"empty" }      → poora bin khaali
 *
 * Delete hote hi crmStore.deleteRow() har row ko yahan archive kar deta hai
 * (activity_log/notifications jaise log collections chhod ke). 30 din se
 * purani entries GET pe apne aap chhant jaati hain.
 */

const COL = "crm_trash";
const KEEP_DAYS = 30;

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

// 30 din se purani entries hata ke jo bachi wapas likhta hai
// Async (cloud) reads: the sync read can be a stale copy on a cold Vercel lambda.
async function loadFresh() {
  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  const all = await readAllAsync<any>(COL);
  const fresh = all.filter((t) => new Date(t.deletedAt).getTime() >= cutoff);
  if (fresh.length !== all.length) await writeAllAsync(COL, fresh, all);
  return fresh;
}

export async function GET(req: NextRequest) {
  if (!((a) => a && (a.role === "admin" || a.role === "super-admin"))(await actorFromRequest(req))) return withCors(req, bad("Admins only.", 403));
  return withCors(req, NextResponse.json({ ok: true, items: await loadFresh() }));
}

export async function POST(req: NextRequest) {
  if (!((a) => a && (a.role === "admin" || a.role === "super-admin"))(await actorFromRequest(req))) return withCors(req, bad("Admins only.", 403));
  try {
    const b = await req.json().catch(() => ({}));
    const op = String(b?.op || "");
    const items = await readAllAsync<any>(COL);

    if (op === "restore") {
      const id = String(b?.id || "");
      const entry = items.find((t) => String(t.id) === id);
      if (!entry) return withCors(req, bad("not found", 404));
      if (!isCrmCollection(entry.collection)) return withCors(req, bad("Cannot restore to that section"));
      // Same id and createdAt as before the delete.
      const row = await restoreRow(entry.collection, entry.row || {});
      await writeAllAsync(COL, items.filter((t) => String(t.id) !== id), items);
      return withCors(req, NextResponse.json({ ok: true, restoredTo: entry.collection, row }));
    }

    if (op === "purge") {
      const id = String(b?.id || "");
      const next = items.filter((t) => String(t.id) !== id);
      if (next.length === items.length) return withCors(req, bad("not found", 404));
      await writeAllAsync(COL, next, items);
      return withCors(req, NextResponse.json({ ok: true }));
    }

    if (op === "empty") {
      await writeAllAsync(COL, [], items);
      return withCors(req, NextResponse.json({ ok: true }));
    }

    return withCors(req, bad("unknown op"));
  } catch (e: any) {
    return withCors(req, bad(e?.message || "trash operation fail", 500));
  }
}

import { NextRequest, NextResponse } from "next/server";
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";
import { createBackup, listBackups, readBackupRaw, restoreBackup } from "@/lib/backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Backup API — System Health page ka "Backups" section isse chalta hai.
 *
 *   GET  /api/crm/backup                    → { ok, backups: [...] }
 *   GET  /api/crm/backup?download=<name>    → backup file (JSON attachment)
 *   POST /api/crm/backup { op: "now" }      → abhi backup banao
 *   POST /api/crm/backup { op: "restore", name } → us backup se data wapas lao
 */

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

const bad = (error: string, status = 400) =>
  NextResponse.json({ ok: false, error }, { status });

export async function GET(req: NextRequest) {
  if (!((a) => a && a.role === "super-admin")(await actorFromRequest(req))) return withCors(req, bad("Only the super admin can do this.", 403));

  const name = req.nextUrl.searchParams.get("download");
  if (name) {
    const raw = readBackupRaw(name);
    if (!raw) return withCors(req, bad("Backup not found", 404));
    return withCors(
      req,
      new NextResponse(raw, {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="${name}"`,
        },
      })
    );
  }
  return withCors(req, NextResponse.json({ ok: true, backups: listBackups() }));
}

export async function POST(req: NextRequest) {
  if (!((a) => a && a.role === "super-admin")(await actorFromRequest(req))) return withCors(req, bad("Only the super admin can do this.", 403));
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.op === "now") {
      const out = createBackup("manual");
      return withCors(req, NextResponse.json({ ok: true, backup: out, backups: listBackups() }));
    }
    if (body?.op === "restore") {
      const name = String(body?.name || "");
      if (!name) return withCors(req, bad("name required"));
      const out = restoreBackup(name);
      return withCors(req, NextResponse.json({ ok: true, ...out, backups: listBackups() }));
    }
    return withCors(req, bad("unknown op"));
  } catch (e: any) {
    return withCors(req, bad(e?.message || "Backup operation failed", 500));
  }
}

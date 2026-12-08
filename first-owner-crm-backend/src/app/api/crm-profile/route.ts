import { NextRequest, NextResponse } from "next/server";
import {
  submitProfile, getCrmProfiles, setProfileStatus, deleteProfile,
  type ProfileStatus,
} from "@/lib/teamProfiles";
import { actorFromRequest, withCors, crmOptions } from "@/lib/crmAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * CRM ↔ website bridge for team-member profiles (same pattern as /api/crm-blog).
 *
 *   GET  ?status=pending&authorId=3        → list profiles (optionally scoped)
 *   POST { op:"save",    profile, author } → employee saves → pending review
 *   POST { op:"approve", id, reviewedBy }  → super-admin approves → LIVE on /team
 *   POST { op:"reject",  id, reviewedBy, note }
 *   POST { op:"delete",  id }
 *
 * Auth: shared secret in "x-crm-key" + origin check (see crmAuth.ts). Role
 * enforcement (who may approve) is asserted by the CRM client.
 */

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function GET(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, bad("Please log in again.", 401));
  const sp = req.nextUrl.searchParams;
  const status = (sp.get("status") || "") as ProfileStatus | "";
  const authorId = sp.get("authorId") || "";
  const profiles = getCrmProfiles({
    status: status || undefined,
    authorId: authorId || undefined,
  });
  return withCors(req, NextResponse.json({ ok: true, profiles }));
}

export async function POST(req: NextRequest) {
  if (!((a) => !!a)(await actorFromRequest(req))) return withCors(req, bad("Please log in again.", 401));
  try {
    const b = await req.json();
    const op = String(b?.op || "");

    if (op === "save") {
      const p = b?.profile || {};
      if (!String(p?.name || "").trim()) return withCors(req, bad("Name is required."));
      if (!String(p?.role || "").trim()) return withCors(req, bad("Role / position is required."));
      const saved = submitProfile({
        ...p,
        authorId: b?.author?.id ?? p?.authorId,
        authorName: b?.author?.name ?? p?.authorName,
      });
      return withCors(req, NextResponse.json({ ok: true, profile: saved }));
    }

    if (op === "approve" || op === "reject") {
      const id = String(b?.id || "");
      const by = String(b?.reviewedBy || "Super Admin");
      const updated = setProfileStatus(
        id,
        op === "approve" ? "approved" : "rejected",
        by,
        op === "reject" ? String(b?.note || "") : "",
      );
      return withCors(req, updated
        ? NextResponse.json({ ok: true, profile: updated })
        : bad("not found", 404));
    }

    if (op === "delete") {
      return withCors(req, deleteProfile(String(b?.id || ""))
        ? NextResponse.json({ ok: true })
        : bad("not found", 404));
    }

    return withCors(req, bad("bad request"));
  } catch {
    return withCors(req, bad("bad request"));
  }
}

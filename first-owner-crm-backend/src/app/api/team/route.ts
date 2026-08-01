import { NextResponse } from "next/server";
import { getPublicProfiles } from "@/lib/teamProfiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public read: approved team profiles only (private contact fields are already
// stripped by getPublicProfiles). Used by the /about team strip to link each
// member to their /team/<slug> page.
export async function GET() {
  return NextResponse.json({ ok: true, items: getPublicProfiles() });
}

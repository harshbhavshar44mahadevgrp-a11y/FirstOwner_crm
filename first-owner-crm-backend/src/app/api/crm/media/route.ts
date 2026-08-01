import { NextRequest, NextResponse } from "next/server";
import { crmAuthed as authed, withCors, crmOptions } from "@/lib/crmAuth";
import {
  listMedia, saveUpload, removeMedia, updateMedia, ALLOWED_EXT, type MediaKind,
} from "@/lib/mediaStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Video upload chhota nahi hota — Next ka default response timeout na kaate.
export const maxDuration = 300;

/*
 * CRM Media Library — server par rakhi photos/videos.
 *
 *   GET    /api/crm/media                  → poori library (newest first)
 *   GET    /api/crm/media?kind=image       → sirf photos ("video" bhi chalega)
 *   GET    /api/crm/media?q=logo           → naam se search
 *   POST   /api/crm/media   (multipart)    → ek ya kai files upload
 *   PATCH  /api/crm/media   { id, name?, folder? } → rename / folder change
 *   DELETE /api/crm/media?id=md_xxx        → row + disk se file dono hatao
 *
 * Files khud /api/crm/media/file?f=<name> se serve hoti hain (alag route),
 * taaki <img> / <video> tag unhe seedha load kar sake.
 */

const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

export async function OPTIONS(req: NextRequest) {
  return crmOptions(req);
}

export async function GET(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  const sp = req.nextUrl.searchParams;
  const kindParam = sp.get("kind");
  const kind: MediaKind | undefined =
    kindParam === "image" || kindParam === "video" ? kindParam : undefined;

  let media = listMedia(kind);
  const q = (sp.get("q") || "").trim().toLowerCase();
  if (q) media = media.filter((m) => m.name.toLowerCase().includes(q) || m.folder.toLowerCase().includes(q));

  return withCors(req, NextResponse.json({ ok: true, media }));
}

export async function POST(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  const ct = req.headers.get("content-type") || "";
  if (!ct.includes("multipart/form-data")) {
    return withCors(req, bad("multipart/form-data bhejo (FormData me file daalo)"));
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return withCors(req, bad("File padhi nahi ja saki — shayad bahut badi hai"));
  }

  // "file" aur "files" dono naam accept — caller kisi bhi tarah bhej sakta hai.
  const incoming = [...form.getAll("file"), ...form.getAll("files")]
    .filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f);

  if (!incoming.length) return withCors(req, bad(`Koi file nahi mili (allowed: ${ALLOWED_EXT.join(", ")})`));

  const uploadedBy = String(form.get("uploadedBy") || "");
  const folder = String(form.get("folder") || "");

  // Ek file fail hone par baaki upload nahi rukni chahiye — har file ka apna
  // nateeja wapas jata hai.
  const media = [];
  const errors: string[] = [];
  for (const file of incoming) {
    try {
      media.push(await saveUpload(file, { uploadedBy, folder }));
    } catch (e: any) {
      errors.push(e?.message || "Upload fail ho gaya");
    }
  }

  if (!media.length) return withCors(req, bad(errors[0] || "Upload fail ho gaya"));
  return withCors(req, NextResponse.json({ ok: true, media, errors }));
}

export async function PATCH(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  const body = await req.json().catch(() => ({} as any));
  const id = String(body?.id || "");
  if (!id) return withCors(req, bad("id chahiye"));

  const item = updateMedia(id, { name: body?.name, folder: body?.folder });
  if (!item) return withCors(req, bad("media nahi mila", 404));
  return withCors(req, NextResponse.json({ ok: true, item }));
}

export async function DELETE(req: NextRequest) {
  if (!authed(req)) return withCors(req, bad("unauthorized", 401));

  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id) return withCors(req, bad("id chahiye"));
  if (!removeMedia(id)) return withCors(req, bad("media nahi mila", 404));
  return withCors(req, NextResponse.json({ ok: true }));
}


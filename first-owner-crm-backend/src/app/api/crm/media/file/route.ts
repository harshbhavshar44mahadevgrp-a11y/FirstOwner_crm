import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { Readable } from "stream";
import { resolveMediaFile } from "@/lib/mediaStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * Media Library ki actual file serve karta hai:
 *   /api/crm/media/file?f=<filename>
 *
 * Filename query me hai, path segment me nahi — sibling /api/crm/[collection]
 * ke saath ek nested dynamic segment (…/file/[name]) Next dev me route resolve
 * nahi kar pata tha. Query param se path poora static rehta hai.
 *
 * Ye route jaan-boojh ke x-crm-key NAHI maangta: <img src> aur <video src>
 * custom header bhej hi nahi sakte, aur yahi file aage Facebook/Instagram ad me
 * public bhi hone wali hai. Guess-proofing filename me chhupi random id se aati
 * hai (mediaStore.saveUpload), aur naam basename tak cut hota hai isliye
 * uploads/ folder ke bahar kuch bhi serve nahi ho sakta.
 *
 * Range requests support hai, warna browser me video seek/scrub nahi hota.
 */

const HEADERS = (mime: string) => ({
  "Content-Type": mime,
  "Accept-Ranges": "bytes",
  // Har upload ka filename unique hai, isliye content kabhi badalta nahi.
  "Cache-Control": "public, max-age=31536000, immutable",
  "Content-Disposition": "inline",
  "X-Content-Type-Options": "nosniff",
});

// Node stream ko Web stream me badlo — Route Handler wahi return karta hai.
const webStream = (path: string, start: number, end: number) =>
  Readable.toWeb(fs.createReadStream(path, { start, end })) as unknown as ReadableStream;

export async function GET(req: NextRequest) {
  const found = resolveMediaFile(req.nextUrl.searchParams.get("f") || "");
  if (!found) return new NextResponse("Not found", { status: 404 });

  const size = fs.statSync(found.path).size;
  const match = /^bytes=(\d*)-(\d*)$/.exec((req.headers.get("range") || "").trim());

  if (match) {
    // "bytes=500-" (aage se sab) aur "bytes=-500" (aakhri 500) dono forms.
    const hasStart = match[1] !== "";
    let start = hasStart ? Number(match[1]) : size - Number(match[2] || 0);
    let end = hasStart ? (match[2] === "" ? size - 1 : Number(match[2])) : size - 1;
    start = Math.max(0, start);
    end = Math.min(size - 1, end);

    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes" },
      });
    }

    return new NextResponse(webStream(found.path, start, end), {
      status: 206,
      headers: {
        ...HEADERS(found.mime),
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }

  return new NextResponse(webStream(found.path, 0, size - 1), {
    status: 200,
    headers: { ...HEADERS(found.mime), "Content-Length": String(size) },
  });
}

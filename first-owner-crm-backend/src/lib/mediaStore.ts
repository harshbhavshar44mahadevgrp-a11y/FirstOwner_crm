// ─────────────────────────────────────────────────────────────────────────────
// mediaStore.ts — CRM Media Library (SERVER ONLY).
//
// Photos aur videos ab browser me nahi, SERVER par rehte hain:
//   • bytes  → <project>/uploads/<unique-file>
//   • ek row → crm_media collection (data/crm_media.json)
//
// Isse jo bhi machine CRM me login karti hai use wahi library dikhti hai —
// Meta Ads ka creative ek computer se upload karke doosre se use kiya ja sakta
// hai. Bytes ko JSON me (base64) rakhna jaan-boojh ke avoid kiya hai, warna ek
// 50 MB video poore data file ko bhaari kar deta.
//   ⚠️ Kabhi bhi client component se import mat karo (node:fs use hota hai).
// ─────────────────────────────────────────────────────────────────────────────
import fs from "fs";
import path from "path";
import { readAll, writeAll, genId } from "./db";

const COL = "crm_media";
const UPLOAD_DIR = path.join(process.cwd(), "uploads");

export type MediaKind = "image" | "video";

export type MediaItem = {
  id: string;
  name: string;        // jo naam user ko dikhega (original filename)
  file: string;        // disk par ka naam — client se kabhi trust nahi kiya jata
  url: string;         // /api/crm/media/file?f=<file>
  kind: MediaKind;
  mime: string;
  size: number;        // bytes
  folder: string;      // simple grouping ("Ads", "Logos", …) — optional
  uploadedBy: string;
  createdAt: string;
};

/* ── kya-kya allowed hai ─────────────────────────────────────────────────────
 * SVG jaan-boojh ke bahar hai: wo same-origin par script chala sakta hai, aur
 * ad creative ke liye uski zarurat bhi nahi.                                  */
const IMAGE_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
  webp: "image/webp", gif: "image/gif", avif: "image/avif",
};
const VIDEO_TYPES: Record<string, string> = {
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", m4v: "video/x-m4v",
};

export const ALLOWED_EXT = [...Object.keys(IMAGE_TYPES), ...Object.keys(VIDEO_TYPES)];

const MAX_IMAGE = 15 * 1024 * 1024;   // 15 MB
const MAX_VIDEO = 200 * 1024 * 1024;  // 200 MB
const mb = (n: number) => `${Math.round(n / (1024 * 1024))} MB`;

/* ── helpers ─────────────────────────────────────────────────────────────── */
function ensureDir() {
  try { if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true }); } catch {}
}

const extOf = (name: string) =>
  String(name || "").split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";

const str = (v: unknown, max = 120) => String(v ?? "").trim().slice(0, max);

export const mediaUrl = (file: string) => `/api/crm/media/file?f=${encodeURIComponent(file)}`;

/* ── reads ───────────────────────────────────────────────────────────────── */
export function listMedia(kind?: MediaKind): MediaItem[] {
  const rows = readAll<MediaItem>(COL);
  const scoped = kind ? rows.filter((m) => m.kind === kind) : rows;
  return scoped.sort((a, b) => ((a.createdAt || "") < (b.createdAt || "") ? 1 : -1));
}

/*
 * Disk par file dhoondo. Naam sirf basename tak reduce hota hai, isliye
 * "../../data/crm_leads.json" jaisa path traversal yahin mar jata hai.
 */
export function resolveMediaFile(name: string): { path: string; mime: string } | null {
  const safe = path.basename(str(name, 200));
  if (!safe || safe.startsWith(".")) return null;
  const mime = IMAGE_TYPES[extOf(safe)] || VIDEO_TYPES[extOf(safe)];
  if (!mime) return null;
  const full = path.join(UPLOAD_DIR, safe);
  // Belt-and-braces: resolve hone ke baad bhi path uploads/ ke andar hi ho.
  if (!full.startsWith(UPLOAD_DIR + path.sep)) return null;
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;
  return { path: full, mime };
}

/* ── writes ──────────────────────────────────────────────────────────────── */
/*
 * Ek uploaded file ko disk + index dono me daalta hai.
 * Validation fail hone par Error phenkta hai — message seedha user ko dikhta
 * hai, isliye Hinglish me hai.
 */
export async function saveUpload(
  file: File,
  opts: { uploadedBy?: string; folder?: string } = {},
): Promise<MediaItem> {
  const original = str((file as any).name || "file", 160);
  const ext = extOf(original);
  const mime = IMAGE_TYPES[ext] || VIDEO_TYPES[ext] || "";
  if (!mime) {
    throw new Error(`"${original}" — ye file type allowed nahi hai (${ALLOWED_EXT.join(", ")})`);
  }

  const kind: MediaKind = IMAGE_TYPES[ext] ? "image" : "video";
  const limit = kind === "image" ? MAX_IMAGE : MAX_VIDEO;
  if (file.size > limit) {
    throw new Error(`"${original}" bahut badi hai (${mb(file.size)}) — ${kind} ki limit ${mb(limit)} hai`);
  }
  if (!file.size) throw new Error(`"${original}" khaali hai`);

  ensureDir();
  // Unique naam: same naam ki do file kabhi ek doosre ko overwrite na karein,
  // aur URL guess na ki ja sake.
  const base =
    original.replace(/\.[^.]+$/, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "media";
  const stored = `${base}-${genId()}.${ext}`;

  const buf = Buffer.from(await file.arrayBuffer());
  // Atomic write: temp file + rename, taaki adhoori file kabhi serve na ho.
  const target = path.join(UPLOAD_DIR, stored);
  const tmp = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, target);

  const item: MediaItem = {
    id: genId("md_"),
    name: original,
    file: stored,
    url: mediaUrl(stored),
    kind,
    mime,
    size: buf.length,
    folder: str(opts.folder, 60),
    uploadedBy: str(opts.uploadedBy, 90),
    createdAt: new Date().toISOString(),
  };
  writeAll(COL, [item, ...readAll<MediaItem>(COL)]);
  return item;
}

/* Index se hatao aur disk se bhi. File pehle hi gayab ho to bhi row jaani chahiye. */
export function removeMedia(id: string): boolean {
  const rows = readAll<MediaItem>(COL);
  const row = rows.find((m) => m.id === id);
  if (!row) return false;
  const found = resolveMediaFile(row.file);
  if (found) { try { fs.unlinkSync(found.path); } catch {} }
  writeAll(COL, rows.filter((m) => m.id !== id));
  return true;
}

/* Rename / re-folder — library badi hone par kaam aata hai. */
export function updateMedia(id: string, patch: { name?: string; folder?: string }): MediaItem | null {
  const rows = readAll<MediaItem>(COL);
  const i = rows.findIndex((m) => m.id === id);
  if (i < 0) return null;
  if (patch.name !== undefined) rows[i].name = str(patch.name, 160) || rows[i].name;
  if (patch.folder !== undefined) rows[i].folder = str(patch.folder, 60);
  writeAll(COL, rows);
  return rows[i];
}

import fs from "fs";
import path from "path";
import os from "os";
import { after } from "next/server";

const PRIMARY_DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "first_owner_crm_data");

// Key env se aani chahiye (Vercel → Settings → Environment Variables).
// Neeche wali fallback purani, repo me leak ho chuki key hai — env set karke
// Supabase se ise rotate kar do, phir ye line hata dena. faceStore.ts bhi
// inhi do env vars ko padhta hai.
const SUPABASE_URL = process.env.SUPABASE_URL || "https://uhfycmfxrlheyjqwjpxh.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_KEY || "sb_secret_BV9alMe95p0755aB7n7ebQ_OcdUZToz";
const BUCKET = "crm-data";

// In-memory fallback cache for Vercel serverless execution
const MEMORY_CACHE: Record<string, any[]> = {};

function getDir(): string {
  try {
    if (!fs.existsSync(TMP_DATA_DIR)) {
      fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
    }
    return TMP_DATA_DIR;
  } catch {
    return PRIMARY_DATA_DIR;
  }
}

function tmpFileFor(col: string) {
  return path.join(TMP_DATA_DIR, `${col}.json`);
}

function primaryFileFor(col: string) {
  return path.join(PRIMARY_DATA_DIR, `${col}.json`);
}

function parseRows(raw: string): any[] | null {
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function readFile(f: string): any[] | null {
  try {
    if (!fs.existsSync(f)) return null;
    const raw = fs.readFileSync(f, "utf8").trim();
    if (!raw) return null;
    return parseRows(raw);
  } catch {
    return null;
  }
}

async function syncToSupabase(col: string, rows: any[]) {
  try {
    await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${col}.json`, {
      method: "POST",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        "x-upsert": "true"
      },
      body: JSON.stringify(rows, null, 2)
    });
  } catch (e) {
    console.error(`syncToSupabase failed for ${col}:`, e);
  }
}

export function readAll<T = any>(col: string): T[] {
  if (MEMORY_CACHE[col] && Array.isArray(MEMORY_CACHE[col])) {
    return MEMORY_CACHE[col] as T[];
  }

  // 1. Read from TMP_DATA_DIR first (contains latest serverless edits)
  const tmpPath = tmpFileFor(col);
  let rows = readFile(tmpPath);

  // 2. If not found in TMP_DATA_DIR, read from PRIMARY_DATA_DIR
  if (!rows) {
    const primaryPath = primaryFileFor(col);
    rows = readFile(primaryPath);
  }

  const result = rows || [];
  MEMORY_CACHE[col] = result;
  return result as T[];
}

export async function readAllAsync<T = any>(col: string): Promise<T[]> {
  // Always fetch fresh data from Supabase Cloud Storage to guarantee persistence across page refreshes and serverless lambdas
  try {
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/${BUCKET}/${col}.json?t=${Date.now()}`, {
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`
      },
      cache: "no-store"
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        MEMORY_CACHE[col] = data;
        try {
          if (!fs.existsSync(TMP_DATA_DIR)) fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
          fs.writeFileSync(tmpFileFor(col), JSON.stringify(data, null, 2), "utf8");
        } catch {}
        try {
          if (fs.existsSync(PRIMARY_DATA_DIR)) {
            fs.writeFileSync(primaryFileFor(col), JSON.stringify(data, null, 2), "utf8");
          }
        } catch {}
        return data as T[];
      }
    }
  } catch {}

  return readAll<T>(col);
}

export async function writeAllAsync(col: string, rows: any[]): Promise<void> {
  MEMORY_CACHE[col] = rows;
  const data = JSON.stringify(rows, null, 2);

  // Write to TMP_DATA_DIR
  try {
    if (!fs.existsSync(TMP_DATA_DIR)) fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
    const tmpPath = tmpFileFor(col);
    const tmp = `${tmpPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, data, "utf8");
    fs.renameSync(tmp, tmpPath);
  } catch {}

  // Write to PRIMARY_DATA_DIR if writable (local dev)
  try {
    if (fs.existsSync(PRIMARY_DATA_DIR)) {
      const primaryPath = primaryFileFor(col);
      const tmp = `${primaryPath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, data, "utf8");
      fs.renameSync(tmp, primaryPath);
    }
  } catch {}

  // Await Supabase cloud storage sync so Vercel lambdas never terminate early before save completes
  await syncToSupabase(col, rows);
}

export function writeAll(col: string, rows: any[]): void {
  const done = writeAllAsync(col, rows).catch(() => {});
  // Vercel pe lambda response ke saath hi freeze ho jaata hai — bina iske
  // Supabase upload beech me mar jaata hai aur row chupchaap gayab. after()
  // lambda ko upload poora hone tak zinda rakhta hai.
  try {
    after(done);
  } catch {
    /* request context ke bahar (script/dev) — fire-and-forget hi theek hai */
  }
}

export function genId(prefix = ""): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

import fs from "fs";
import path from "path";
import os from "os";

const PRIMARY_DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "first_owner_crm_data");

const SUPABASE_URL = "https://uhfycmfxrlheyjqwjpxh.supabase.co";
const SUPABASE_KEY = "sb_secret_BV9alMe95p0755aB7n7ebQ_OcdUZToz";
const BUCKET = "crm-data";

// In-memory fallback cache for Vercel serverless execution
const MEMORY_CACHE: Record<string, any[]> = {};

function getDir(): string {
  try {
    if (!fs.existsSync(PRIMARY_DATA_DIR)) {
      fs.mkdirSync(PRIMARY_DATA_DIR, { recursive: true });
    }
    const testFile = path.join(PRIMARY_DATA_DIR, `.write_test_${Date.now()}`);
    fs.writeFileSync(testFile, "1");
    fs.unlinkSync(testFile);
    return PRIMARY_DATA_DIR;
  } catch {
    try {
      if (!fs.existsSync(TMP_DATA_DIR)) {
        fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
      }
      return TMP_DATA_DIR;
    } catch {
      return PRIMARY_DATA_DIR;
    }
  }
}

function fileFor(col: string) {
  const dir = getDir();
  return path.join(dir, `${col}.json`);
}

function bakFor(col: string) {
  const dir = getDir();
  return path.join(dir, `${col}.bak.json`);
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
  } catch {}
}

export function readAll<T = any>(col: string): T[] {
  if (MEMORY_CACHE[col] && Array.isArray(MEMORY_CACHE[col])) {
    return MEMORY_CACHE[col] as T[];
  }
  const f = fileFor(col);
  let rows = readFile(f);
  if (!rows) {
    const bak = readFile(bakFor(col));
    if (bak && bak.length) rows = bak;
  }
  if (!rows) {
    const altFile = path.join(PRIMARY_DATA_DIR, `${col}.json`);
    rows = readFile(altFile);
  }
  const result = rows || [];
  MEMORY_CACHE[col] = result;
  return result as T[];
}

export function writeAll(col: string, rows: any[]): void {
  MEMORY_CACHE[col] = rows;
  try {
    const dir = getDir();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const f = fileFor(col);
    const data = JSON.stringify(rows, null, 2);
    try {
      const cur = readFile(f);
      if (cur && cur.length) fs.copyFileSync(f, bakFor(col));
    } catch {}
    const tmp = `${f}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, data, "utf8");
    fs.renameSync(tmp, f);
  } catch {}

  syncToSupabase(col, rows);
}

export function genId(prefix = ""): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

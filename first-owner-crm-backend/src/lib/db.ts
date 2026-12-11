import fs from "fs";
import path from "path";
import os from "os";
import { after } from "next/server";
import { mergeRows } from "./mergeRows";

const PRIMARY_DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "first_owner_crm_data");

// Keys ONLY from env. (A hard-coded fallback key used to live here; it was
// rotated on Supabase, so without env every cloud read silently failed over to
// the repo's stale data/*.json. Without a key the CRM runs in clean file mode.)
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_KEY || "";
const BUCKET = "crm-data";

/** Cloud storage on? (both env vars must be set) */
const CLOUD_ON = Boolean(SUPABASE_URL && SUPABASE_KEY);

// In-memory cache — avoids a second fetch inside the same lambda.
const MEMORY_CACHE: Record<string, any[]> = {};

/*
 * DELETES ARE EXPLICIT.
 *
 * A write merges the caller's list onto the cloud's current version. Rows that
 * another request added in the meantime are kept. The only rows that get
 * removed are those the caller READ (`seen`) and then left out of its new list.
 * `seen` is passed per call — it is never a module-level snapshot shared by
 * concurrent requests, which used to let request A delete what request B had
 * just added. Callers that only add or update rows pass nothing.
 */

function objectUrl(col: string, authenticated = false) {
  const seg = authenticated ? "object/authenticated" : "object";
  return `${SUPABASE_URL}/storage/v1/${seg}/${BUCKET}/${col}.json`;
}

const cloudHeaders = () => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
});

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

function mirrorToDisk(col: string, data: string) {
  try {
    if (!fs.existsSync(TMP_DATA_DIR)) fs.mkdirSync(TMP_DATA_DIR, { recursive: true });
    const tmpPath = tmpFileFor(col);
    const tmp = `${tmpPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, data, "utf8");
    fs.renameSync(tmp, tmpPath);
  } catch {}
  try {
    // Local dev also updates the repo's data/ — on Vercel that is read-only and
    // throws, which is fine (the cloud is the truth there).
    if (fs.existsSync(PRIMARY_DATA_DIR)) {
      const primaryPath = primaryFileFor(col);
      const tmp = `${primaryPath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, data, "utf8");
      fs.renameSync(tmp, primaryPath);
    }
  } catch {}
}

/**
 * Fresh list from the cloud.
 *   array → the object's content (possibly empty)
 *   null  → could not read (error) — distinct from "empty"
 *   { missing: true } → the object does not exist yet (new collection)
 */
let lastCloudMissing = false;
async function cloudRead(col: string): Promise<any[] | null> {
  lastCloudMissing = false;
  try {
    const res = await fetch(`${objectUrl(col, true)}?t=${Date.now()}`, {
      headers: cloudHeaders(),
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      return Array.isArray(data) ? data : null;
    }
    const body = await res.text().catch(() => "");
    // Object not created yet (new collection) → truly empty. Anything else is an error.
    // Supabase Storage answers a missing object with HTTP 400 + {"statusCode":"404","error":"not_found"}.
    const missing = res.status === 404
      ? /object|not_?found|resource/i.test(body || "not found")
      : res.status === 400 && /not_?found|"statusCode"\s*:\s*"?404/i.test(body);
    if (missing) {
      lastCloudMissing = true;
      return [];
    }
    console.error(`db: cloud read ${col} fail — HTTP ${res.status} ${body.slice(0, 160)}`);
    return null;
  } catch (e) {
    console.error(`db: cloud read ${col} fail`, e);
    return null;
  }
}

/** True when the last cloud read found no object at all (first run). */
export const cloudObjectMissing = () => lastCloudMissing;
export const cloudEnabled = () => CLOUD_ON;

export function readAll<T = any>(col: string): T[] {
  if (MEMORY_CACHE[col] && Array.isArray(MEMORY_CACHE[col])) {
    return MEMORY_CACHE[col] as T[];
  }
  let rows = readFile(tmpFileFor(col));
  if (!rows) rows = readFile(primaryFileFor(col));
  const result = rows || [];
  MEMORY_CACHE[col] = result;
  return result as T[];
}

export async function readAllAsync<T = any>(col: string): Promise<T[]> {
  // Local file mode: every route bundle has its own MEMORY_CACHE, so re-read the
  // file (writes already go to disk) or one route serves another's stale rows.
  if (!CLOUD_ON) { delete MEMORY_CACHE[col]; return readAll<T>(col); }

  const data = await cloudRead(col);
  if (data) {
    MEMORY_CACHE[col] = data;
    mirrorToDisk(col, JSON.stringify(data, null, 2));
    return data as T[];
  }
  // Could not read the cloud. The memory cache is this lambda's best truth;
  // otherwise empty (and a later write will not delete anything).
  const cached = MEMORY_CACHE[col];
  if (Array.isArray(cached)) return cached as T[];
  return [] as T[];
}

/**
 * Save `rows`. Pass `seen` (the list you read before changing it) when your
 * change REMOVES rows; without it nothing is ever deleted from the cloud.
 */
export async function writeAllAsync(col: string, rows: any[], seen?: any[]): Promise<void> {
  if (!CLOUD_ON) {
    MEMORY_CACHE[col] = rows;
    mirrorToDisk(col, JSON.stringify(rows, null, 2));
    return;
  }

  const cloudNow = await cloudRead(col);
  if (!cloudNow) {
    // Cloud unreadable — failing clearly beats a blind overwrite that would
    // wipe every row. The user sees "not saved"; the data stays as it was.
    throw new Error(`db: ${col} could not read from cloud — save blocked (data is safe)`);
  }

  const merged = mergeRows(seen || [], rows, cloudNow);
  const data = JSON.stringify(merged, null, 2);

  const res = await fetch(objectUrl(col), {
    method: "POST",
    headers: { ...cloudHeaders(), "Content-Type": "application/json", "x-upsert": "true" },
    body: data,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`db: ${col} cloud save failed — HTTP ${res.status} ${body.slice(0, 160)}`);
  }

  MEMORY_CACHE[col] = merged;
  mirrorToDisk(col, data);
}

/** Remove the rows matching `where` — reads fresh, so it only deletes what it saw. */
export async function removeRowsAsync(col: string, where: (r: any) => boolean): Promise<number> {
  const rows = await readAllAsync<any>(col);
  const keep = rows.filter((r) => !where(r));
  if (keep.length === rows.length) return 0;
  await writeAllAsync(col, keep, rows);
  return rows.length - keep.length;
}

export function writeAll(col: string, rows: any[], seen?: any[]): void {
  const done = writeAllAsync(col, rows, seen).catch((e) => {
    console.error(`db: writeAll ${col} fail`, e);
  });
  // On Vercel the lambda freezes with the response — after() keeps it alive
  // until the upload finishes, otherwise rows vanish silently.
  try {
    after(done);
  } catch {
    /* outside a request context (script/dev) — fire-and-forget is fine */
  }
}

export function genId(prefix = ""): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

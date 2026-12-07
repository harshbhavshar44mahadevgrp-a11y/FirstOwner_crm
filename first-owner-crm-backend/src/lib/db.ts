import fs from "fs";
import path from "path";
import os from "os";
import { after } from "next/server";
import { mergeRows } from "./mergeRows";

const PRIMARY_DATA_DIR = path.join(process.cwd(), "data");
const TMP_DATA_DIR = path.join(os.tmpdir(), "first_owner_crm_data");

// ─────────────────────────────────────────────────────────────────────────────
// Keys SIRF env se. Pehle yahan ek hardcoded fallback key padi thi jo Supabase
// par rotate ho chuki hai — matlab jahan env set nahi (Preview deployment,
// local dev) wahan HAR cloud read 403 de kar chupchaap repo ke purane
// data/*.json par gir jaata tha. Nateeja: nayi entry save hoti hui dikhti thi
// par agle refresh pe gayab, aur screen par mahino purana data. Ab key na ho to
// CRM saaf file-mode me chalti hai, galat cloud call karke data nahi bigadti.
// ─────────────────────────────────────────────────────────────────────────────
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_KEY = process.env.SUPABASE_KEY || "";
const BUCKET = "crm-data";

/** Cloud storage chalu hai? (dono env var hon tabhi) */
const CLOUD_ON = Boolean(SUPABASE_URL && SUPABASE_KEY);

// In-memory cache — ek hi lambda ke andar dobara fetch na karna pade.
const MEMORY_CACHE: Record<string, any[]> = {};

/*
 * BASE = is lambda ne cloud se JO list padhi thi, uska snapshot.
 *
 * Isi se pata chalta hai ki caller ne kya BADLA: jo id BASE me thi aur nayi
 * list me nahi — wo delete hui; baaki sab add/update. Write ke waqt hum cloud
 * ka TAAZA version lete hain aur usi par ye badlav lagate hain (3-way merge).
 *
 * Isliye do lambda saath likhein to bhi ek dusre ki rows nahi udati — pehle
 * poora array overwrite hota tha, to beech me aayi entry chup-chaap mit jaati
 * thi. Aur jahan BASE pata hi nahi (sync readAll, cache khaali) wahan BASE=[]
 * maana jaata hai: kuch delete nahi hota, sirf rows judti hain. Data jaane ka
 * raasta hi band.
 */
const BASE: Record<string, any[]> = {};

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
    // Local dev me repo ka data/ bhi update — Vercel pe ye read-only hai, throw
    // ho kar yahin ruk jaata hai (wahan cloud hi sach hai).
    if (fs.existsSync(PRIMARY_DATA_DIR)) {
      const primaryPath = primaryFileFor(col);
      const tmp = `${primaryPath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, data, "utf8");
      fs.renameSync(tmp, primaryPath);
    }
  } catch {}
}

/** Cloud se taaza list. `null` = padh hi nahi paaye (error) — khaali se alag. */
async function cloudRead(col: string): Promise<any[] | null> {
  try {
    const res = await fetch(`${objectUrl(col, true)}?t=${Date.now()}`, {
      headers: cloudHeaders(),
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      return Array.isArray(data) ? data : null;
    }
    // Object abhi bana hi nahi (nayi collection) → sach me khaali hai.
    const body = await res.text().catch(() => "");
    if (res.status === 404 || /not_?found/i.test(body)) return [];
    console.error(`db: cloud read ${col} fail — HTTP ${res.status} ${body.slice(0, 160)}`);
    return null;
  } catch (e) {
    console.error(`db: cloud read ${col} fail`, e);
    return null;
  }
}

export function readAll<T = any>(col: string): T[] {
  if (MEMORY_CACHE[col] && Array.isArray(MEMORY_CACHE[col])) {
    return MEMORY_CACHE[col] as T[];
  }

  let rows = readFile(tmpFileFor(col));
  if (!rows) rows = readFile(primaryFileFor(col));
  const result = rows || [];
  MEMORY_CACHE[col] = result;

  /*
   * BASE is read par bharosa nahi karta jab cloud chalu hai.
   *
   * Sync me cloud fetch nahi ho sakta, to file se padha hua data PURANA ho
   * sakta hai (repo ka data/ mahino purana hai). Use BASE maan lein to write
   * ke waqt merge sochta: "jo id BASE me thi aur ab nahi, wo delete hui" —
   * aur cloud ki saari nayi rows ud jaatin. BASE khaali rakhne se write sirf
   * rows jodta hai, mitata kabhi nahi.
   *
   * ponytail: isse ye purane sync-read routes (brochures / packages /
   * crm-blog / trash / media / team-profiles / feedback) cold lambda par
   * purana data dikha sakte hain — par data kharab nahi karte. Pakka fix:
   * unke read `await readAllAsync` kar dena.
   */
  BASE[col] = CLOUD_ON ? [] : result;
  return result as T[];
}

export async function readAllAsync<T = any>(col: string): Promise<T[]> {
  // Local file mode: every route bundle has its own MEMORY_CACHE, so re-read the
  // file (writes already go to disk) or one route serves another's stale rows.
  if (!CLOUD_ON) { delete MEMORY_CACHE[col]; return readAll<T>(col); }

  const data = await cloudRead(col);
  if (data) {
    MEMORY_CACHE[col] = data;
    BASE[col] = data;
    mirrorToDisk(col, JSON.stringify(data, null, 2));
    return data as T[];
  }

  // Cloud padh nahi paaye. Memory cache ho to wahi (usi request ka sach hai),
  // warna khaali — aur BASE khaali, taaki write kuch mitaye na.
  const cached = MEMORY_CACHE[col];
  if (Array.isArray(cached)) return cached as T[];
  BASE[col] = [];
  return [] as T[];
}

const mergeOntoCloud = (col: string, next: any[], cloudNow: any[]) =>
  mergeRows(Array.isArray(BASE[col]) ? BASE[col] : [], next, cloudNow);

export async function writeAllAsync(col: string, rows: any[]): Promise<void> {
  if (!CLOUD_ON) {
    MEMORY_CACHE[col] = rows;
    BASE[col] = rows;
    mirrorToDisk(col, JSON.stringify(rows, null, 2));
    return;
  }

  const cloudNow = await cloudRead(col);
  if (!cloudNow) {
    // Cloud padha hi nahi gaya — blind overwrite karke saari purani rows
    // udane se accha hai saaf fail karna. Caller ko error milega, user ko
    // "save nahi hua" dikhega, aur data waisa hi bacha rahega.
    throw new Error(`db: ${col} could not read from cloud — save blocked (data is safe)`);
  }

  const merged = mergeOntoCloud(col, rows, cloudNow);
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
  BASE[col] = merged;
  mirrorToDisk(col, data);
}

export function writeAll(col: string, rows: any[]): void {
  const done = writeAllAsync(col, rows).catch((e) => {
    console.error(`db: writeAll ${col} fail`, e);
  });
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

// ─────────────────────────────────────────────────────────────────────────────
// backup.ts — automatic daily backup (SERVER ONLY).
//
// Har din ki pehli API request pe data/ ke saare JSON collections ka ek
// snapshot backups/backup-YYYY-MM-DD.json me ban jata hai. 30 din se purane
// auto-delete. System Health page se manual backup, download aur restore
// bhi ho sakta hai. Koi external service nahi chahiye — sab local hai.
// ─────────────────────────────────────────────────────────────────────────────
import fs from "fs";
import path from "path";
import { writeAll } from "./db";

const DATA_DIR = path.join(process.cwd(), "data");
const BACKUP_DIR = path.join(process.cwd(), "backups");
const KEEP_DAILY = 30;      // itne din ke daily backups rakhte hain
const KEEP_PRERESTORE = 5;  // restore se pehle wale safety snapshots

const ensureDir = () => {
  try { if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true }); } catch {}
};
const localDay = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const dailyFile = (day: string) => path.join(BACKUP_DIR, `backup-${day}.json`);

// data/*.json (bak files chhod ke) → { collection: rows }
function snapshotData() {
  const collections: Record<string, any[]> = {};
  let rowCount = 0;
  let files: string[] = [];
  try { files = fs.readdirSync(DATA_DIR); } catch { return { collections, rowCount }; }
  for (const f of files) {
    // Imported lead rows are temporary (deleted after 7 days), so they are not backed up.
    if (!f.endsWith(".json") || f.endsWith(".bak.json") || f === "crm_lead_imports.json") continue;
    try {
      const rows = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf8"));
      if (Array.isArray(rows)) {
        collections[f.replace(/\.json$/, "")] = rows;
        rowCount += rows.length;
      }
    } catch { /* corrupt file skip — backup rukna nahi chahiye */ }
  }
  return { collections, rowCount };
}

function writeSnapshot(target: string, reason: string) {
  const { collections, rowCount } = snapshotData();
  const payload = {
    version: 1,
    app: "first-owner-crm",
    day: localDay(),
    createdAt: new Date().toISOString(),
    reason,
    rowCount,
    collectionCount: Object.keys(collections).length,
    collections,
  };
  const tmp = `${target}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(payload), "utf8");
  fs.renameSync(tmp, target);
  return { name: path.basename(target), rowCount, collections: payload.collectionCount };
}

function prune() {
  let files: string[] = [];
  try { files = fs.readdirSync(BACKUP_DIR); } catch { return; }
  const daily = files.filter((f) => /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse();
  const pre = files.filter((f) => /^backup-prerestore-\d+\.json$/.test(f)).sort().reverse();
  [...daily.slice(KEEP_DAILY), ...pre.slice(KEEP_PRERESTORE)].forEach((f) => {
    try { fs.unlinkSync(path.join(BACKUP_DIR, f)); } catch {}
  });
}

// Manual "Backup Now" — aaj ki file overwrite ho jaati hai (latest state).
export function createBackup(reason = "manual") {
  ensureDir();
  const out = writeSnapshot(dailyFile(localDay()), reason);
  prune();
  return out;
}

// Har API request se call hota hai — sasta hai (din me ek fs check ke baad
// module guard). Aaj ka backup nahi bana ho to bana deta hai.
let checkedDay = "";
export function ensureDailyBackup() {
  const day = localDay();
  if (checkedDay === day) return;
  ensureDir();
  try {
    if (!fs.existsSync(dailyFile(day))) writeSnapshot(dailyFile(day), "auto-daily");
    prune();
  } catch { /* backup fail hone se API nahi rukni chahiye */ }
  checkedDay = day;
}

export function listBackups() {
  ensureDir();
  let files: string[] = [];
  try { files = fs.readdirSync(BACKUP_DIR); } catch { return []; }
  return files
    .filter((f) => /^backup-[\w.-]+\.json$/.test(f))
    .map((f) => {
      const st = fs.statSync(path.join(BACKUP_DIR, f));
      let meta: any = {};
      try {
        // File ka sirf shuru ka hissa padh ke meta nikalte hain (poora nahi)
        const fd = fs.openSync(path.join(BACKUP_DIR, f), "r");
        const buf = Buffer.alloc(400);
        fs.readSync(fd, buf, 0, 400, 0);
        fs.closeSync(fd);
        const head = buf.toString("utf8");
        meta.rowCount = Number((head.match(/"rowCount":(\d+)/) || [])[1]) || undefined;
        meta.collectionCount = Number((head.match(/"collectionCount":(\d+)/) || [])[1]) || undefined;
        meta.reason = (head.match(/"reason":"([^"]+)"/) || [])[1];
        meta.createdAt = (head.match(/"createdAt":"([^"]+)"/) || [])[1];
      } catch {}
      return {
        name: f,
        size: st.size,
        modified: st.mtime.toISOString(),
        ...meta,
      };
    })
    .sort((a, b) => (a.modified < b.modified ? 1 : -1));
}

const SAFE_NAME = /^backup-[\w.-]+\.json$/;

export function readBackupRaw(name: string): string | null {
  if (!SAFE_NAME.test(name)) return null;
  const p = path.join(BACKUP_DIR, name);
  try {
    if (!fs.existsSync(p)) return null;
    return fs.readFileSync(p, "utf8");
  } catch { return null; }
}

// Restore — pehle abhi ke data ka safety snapshot banta hai, phir backup ke
// collections wapas likhe jaate hain. writeAll() sirf ALLOWED collections
// manta hai, isliye koi bahar ki file data me nahi ghus sakti.
export function restoreBackup(name: string) {
  const raw = readBackupRaw(name);
  if (!raw) throw new Error("Backup file not found");
  let data: any;
  try { data = JSON.parse(raw); } catch { throw new Error("Backup file is corrupt"); }
  const collections = data?.collections;
  if (!collections || typeof collections !== "object") throw new Error("Invalid backup format");

  ensureDir();
  const safetyName = `backup-prerestore-${Date.now()}.json`;
  writeSnapshot(path.join(BACKUP_DIR, safetyName), `pre-restore of ${name}`);

  let restored = 0, skipped = 0, rows = 0;
  for (const [col, list] of Object.entries(collections)) {
    if (!Array.isArray(list)) { skipped++; continue; }
    try {
      writeAll(col, list); // unknown collection → throw → skip
      restored++;
      rows += list.length;
    } catch { skipped++; }
  }
  prune();
  return { restored, skipped, rows, safety: safetyName };
}

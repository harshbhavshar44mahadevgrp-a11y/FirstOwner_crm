/*
 * Live CRM ka staff data clear karta hai (Supabase Storage = asli source).
 * Repo ke data/*.json sirf fallback hain — unhe khaali karne se kuch nahi hota.
 *
 * Chalane ka tareeka:
 *   node scripts/clear-staff-data.mjs           <- pehle backup + preview (kuch delete nahi)
 *   node scripts/clear-staff-data.mjs --apply   <- actually clear kare
 *
 * Backups scripts/_backup-<timestamp>/ me chali jaati hain. Wapas chahiye to
 * usi folder ki file uthakar Supabase dashboard se re-upload kar dena.
 */
import fs from 'fs'
import path from 'path'

const SUPABASE_URL = 'https://uhfycmfxrlheyjqwjpxh.supabase.co'
const SUPABASE_KEY = 'sb_secret_BV9alMe95p0755aB7n7ebQ_OcdUZToz'
const BUCKET = 'crm-data'
const H = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }

// khaali karni hain
const WIPE = [
  'crm_staff',
  'crm_attendance',
  'crm_daily_tasks',
  'crm_daily_updates',
  'crm_login_history',
  'crm_notifications',
]
// isme sirf super-admin bachega
const KEEP_SUPER_ADMIN = 'crm_users'

const apply = process.argv.includes('--apply')
const backupDir = path.join(import.meta.dirname, `_backup-${Date.now()}`)

async function read(col) {
  const r = await fetch(
    `${SUPABASE_URL}/storage/v1/object/authenticated/${BUCKET}/${col}.json?t=${Date.now()}`,
    { headers: H, cache: 'no-store' },
  )
  if (!r.ok) return null
  const d = await r.json()
  return Array.isArray(d) ? d : null
}

async function write(col, rows) {
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${col}.json`, {
    method: 'POST',
    headers: { ...H, 'Content-Type': 'application/json', 'x-upsert': 'true' },
    body: JSON.stringify(rows, null, 2),
  })
  if (!r.ok) throw new Error(`${col} write failed: ${r.status} ${await r.text()}`)
}

fs.mkdirSync(backupDir, { recursive: true })

for (const col of [...WIPE, KEEP_SUPER_ADMIN]) {
  const rows = await read(col)
  if (rows === null) {
    console.log(`${col.padEnd(22)} — cloud pe nahi mila, skip`)
    continue
  }
  fs.writeFileSync(path.join(backupDir, `${col}.json`), JSON.stringify(rows, null, 2))

  const next = col === KEEP_SUPER_ADMIN ? rows.filter((u) => u.role === 'super-admin') : []
  console.log(`${col.padEnd(22)} ${rows.length} -> ${next.length}`)
  if (apply) await write(col, next)
}

console.log(`\nbackup: ${backupDir}`)
console.log(apply ? 'DONE — live data clear ho gaya.' : 'PREVIEW only. Sach me clear karne ke liye: --apply')

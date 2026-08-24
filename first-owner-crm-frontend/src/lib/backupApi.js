import { authHeaders } from './session'
// backupApi.js — System Health ke "Data Backups" section ka server client.
// Backend /api/crm/backup se baat karta hai (list / backup now / download / restore).
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || ''

// Har call pe banta hai taaki session token (login ke baad mila) hamesha saath jaye.
const headers = () => ({ 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() })
const URL = `${BASE}/api/crm/backup`

async function handle(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

export async function apiListBackups() {
  const d = await handle(await fetch(URL, { headers: headers(), cache: 'no-store' }))
  return d.backups || []
}

export async function apiBackupNow() {
  return handle(await fetch(URL, { method: 'POST', headers: headers(), body: JSON.stringify({ op: 'now' }) }))
}

export async function apiRestoreBackup(name) {
  return handle(await fetch(URL, { method: 'POST', headers: headers(), body: JSON.stringify({ op: 'restore', name }) }))
}

// Download — x-crm-key header chahiye isliye seedha <a href> nahi chalega;
// fetch karke blob se save karte hain.
export async function apiDownloadBackup(name) {
  const res = await fetch(`${URL}?download=${encodeURIComponent(name)}`, { headers: headers() })
  if (!res.ok) throw new Error('Backup download nahi ho paya.')
  const blob = await res.blob()
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  window.URL.revokeObjectURL(url)
}

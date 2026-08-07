import { authHeaders } from './session'
// ─────────────────────────────────────────────────────────────────────────────
// packagesApi.js — website ke ASLI service packages (cms_packages) ka client.
//
// Yahi packages public inquiry form (/services/register) dikhata hai.
// Super-admin yahan se add/edit/hide karta hai — delivery mode, slots, options —
// aur sab kuch real-time public form me reflect hota hai.
// ─────────────────────────────────────────────────────────────────────────────
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || ''
// Har call pe banta hai taaki session token (login ke baad mila) hamesha saath jaye.
const headers = () => ({ 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() })
const url = `${BASE}/api/crm/packages`

async function handle(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

export async function listPackages() {
  const d = await handle(await fetch(url, { headers: headers(), cache: 'no-store' }))
  return d.packages || []
}

export async function createPackage(data) {
  const d = await handle(await fetch(url, { method: 'POST', headers: headers(), body: JSON.stringify({ data }) }))
  return d.package
}

export async function updatePackage(id, data) {
  const d = await handle(await fetch(url, { method: 'PATCH', headers: headers(), body: JSON.stringify({ id, data }) }))
  return d.package
}

export async function deletePackage(id) {
  await handle(await fetch(`${url}?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: headers() }))
  return true
}

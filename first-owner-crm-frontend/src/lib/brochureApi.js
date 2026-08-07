import { authHeaders } from './session'
// ─────────────────────────────────────────────────────────────────────────────
// brochureApi.js — Brochure Studio ka server client.
//
// Brochure ka rendered HTML server pe jata hai aur ek public link wapas aata
// hai (/b/<id>). Wahi link employee client ko WhatsApp pe bhejta hai.
// ─────────────────────────────────────────────────────────────────────────────
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || ''
// Har call pe banta hai taaki session token (login ke baad mila) hamesha saath jaye.
const headers = () => ({ 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() })
const url = `${BASE}/api/crm/brochures`

async function handle(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

/** Saved brochures. `by` do to sirf usi employee ki (employee apni hi dekhe). */
export async function listBrochures(by) {
  const q = by ? `?by=${encodeURIComponent(by)}` : ''
  const d = await handle(await fetch(url + q, { headers: headers(), cache: 'no-store' }))
  return d.brochures || []
}

/** Ek brochure poori — edit ke liye (HTML ke saath). */
export async function getBrochure(id) {
  const d = await handle(await fetch(`${url}?id=${encodeURIComponent(id)}&full=1`, { headers: headers(), cache: 'no-store' }))
  return { ...d.brochure, url: d.url }
}

/** Nayi brochure save → { id, url, brochure } */
export async function createBrochure(data) {
  return handle(await fetch(url, { method: 'POST', headers: headers(), body: JSON.stringify({ data }) }))
}

/** Existing brochure update — share link wahi rehta hai. */
export async function updateBrochure(id, data) {
  return handle(await fetch(url, { method: 'PATCH', headers: headers(), body: JSON.stringify({ id, data }) }))
}

export async function deleteBrochure(id) {
  await handle(await fetch(`${url}?id=${encodeURIComponent(id)}`, { method: 'DELETE', headers: headers() }))
  return true
}

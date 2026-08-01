// ─────────────────────────────────────────────────────────────────────────────
// crmApi.js — the CRM's server data client.
// Every section (leads, orders, customers, …) talks to the main website's
// /api/crm/<collection> endpoint, so data is shared across users and machines
// instead of living in one browser's localStorage.
// ─────────────────────────────────────────────────────────────────────────────
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'

const headers = { 'Content-Type': 'application/json', 'x-crm-key': KEY }
const url = (col, qs) => `${BASE}/api/crm/${col}${qs ? `?${qs}` : ''}`

async function handle(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

// List rows. `filter` becomes exact-match query params, e.g. { status: 'Open' }.
export async function apiList(col, filter) {
  const qs = new URLSearchParams()
  Object.entries(filter || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
  })
  const d = await handle(await fetch(url(col, qs.toString()), { headers, cache: 'no-store' }))
  return d.rows || []
}

export async function apiCreate(col, data) {
  const d = await handle(await fetch(url(col), { method: 'POST', headers, body: JSON.stringify({ data }) }))
  return d.row
}

export async function apiUpdate(col, id, data) {
  const d = await handle(await fetch(url(col), { method: 'PATCH', headers, body: JSON.stringify({ id, data }) }))
  return d.row
}

export async function apiDelete(col, id) {
  await handle(await fetch(url(col, `id=${encodeURIComponent(id)}`), { method: 'DELETE', headers }))
  return true
}

// One-time import of a section's built-in demo rows. The server ignores this
// if the collection already has data, so it can never overwrite real work.
export async function apiSeed(col, rows) {
  const d = await handle(await fetch(url(col), { method: 'POST', headers, body: JSON.stringify({ op: 'seed', rows }) }))
  return d.rows || []
}

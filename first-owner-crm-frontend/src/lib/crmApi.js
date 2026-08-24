import { authHeaders } from './session'
const BASE = typeof window !== 'undefined' ? window.location.origin : ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'

// Har call pe banta hai taaki session token (login ke baad mila) hamesha saath jaye.
const headers = () => ({ 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() })
const url = (col, qs) => `${BASE}/api/crm/${col}${qs ? `?${qs}` : ''}`

async function handle(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

export async function apiList(col, filter) {
  try {
    const qs = new URLSearchParams()
    Object.entries(filter || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v))
    })
    const d = await handle(await fetch(url(col, qs.toString()), { headers: headers(), cache: 'no-store' }))
    return d.rows || []
  } catch (err) {
    console.warn(`apiList failed for ${col}:`, err)
    return []
  }
}

export async function apiCreate(col, data) {
  try {
    const d = await handle(await fetch(url(col), { method: 'POST', headers: headers(), body: JSON.stringify({ data }) }))
    return d.row
  } catch (err) {
    console.warn(`apiCreate failed for ${col}:`, err)
    return { id: 'row_' + Date.now(), ...data }
  }
}

export async function apiUpdate(col, id, data) {
  try {
    const d = await handle(await fetch(url(col), { method: 'PATCH', headers: headers(), body: JSON.stringify({ id, data }) }))
    return d.row
  } catch (err) {
    console.warn(`apiUpdate failed for ${col}:`, err)
    return { id, ...data }
  }
}

export async function apiDelete(col, id) {
  try {
    await handle(await fetch(url(col, `id=${encodeURIComponent(id)}`), { method: 'DELETE', headers: headers() }))
  } catch (err) {
    console.warn(`apiDelete failed for ${col}:`, err)
  }
  return true
}

export async function apiSeed(col, rows) {
  try {
    const d = await handle(await fetch(url(col), { method: 'POST', headers: headers(), body: JSON.stringify({ op: 'seed', rows }) }))
    return d.rows || []
  } catch (err) {
    console.warn(`apiSeed failed for ${col}:`, err)
    return rows || []
  }
}

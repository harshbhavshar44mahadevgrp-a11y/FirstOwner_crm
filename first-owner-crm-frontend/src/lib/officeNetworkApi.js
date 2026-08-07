import { authHeaders } from './session'
// ─────────────────────────────────────────────────────────────────────────────
// officeNetworkApi.js — OFFICE NETWORK LOGIN RESTRICTION ka client  [NEW]
//
// Server pe /api/crm/office-network route se baat karta hai. Asli check server
// pe hota hai (yahan se sirf status dikhta hai / config manage hoti hai) —
// browser se koi bypass mumkin nahi.
// ─────────────────────────────────────────────────────────────────────────────
const BASE = typeof window !== 'undefined' ? window.location.origin : ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'
// Har call pe banta hai taaki session token (login ke baad mila) hamesha saath jaye.
const headers = () => ({ 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() })
const URL_ = `${BASE}/api/crm/office-network`

// Wahi message jo server bhejta hai — session restore ke waqt local fallback.
export const OFFICE_NETWORK_DENIED_MESSAGE =
  "Login is only allowed when connected to Airtel_FIRST Owner company Wi-Fi network."

async function call(body) {
  const res = await fetch(URL_, { method: 'POST', headers: headers(), body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

// Admin panel ka poora snapshot (config + whitelist + mera current IP)
export async function apiOfficeNetStatus() {
  const res = await fetch(URL_, { headers: headers(), cache: 'no-store' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Office network settings load nahi hui.')
  return data
}

// Login screen / session restore: "is role ko abhi allow karein?"
export const apiOfficeNetCheck = (role) => call({ op: 'check', role })

/* ---- Super-Admin only (server role verify karta hai) ---- */
export const apiAddOfficeIp = (actorId, entry) => call({ op: 'create', actorId, entry })
export const apiAddCurrentOfficeIp = (actorId, label) => call({ op: 'addCurrent', actorId, label })
export const apiUpdateOfficeIp = (actorId, id, entry) => call({ op: 'update', actorId, id, entry })
export const apiDeleteOfficeIp = (actorId, id) => call({ op: 'delete', actorId, id })
export const apiSaveOfficeNetConfig = (actorId, config) => call({ op: 'config', actorId, config })

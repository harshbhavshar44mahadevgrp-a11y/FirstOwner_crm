import { authHeaders, clearToken, getToken } from './session'

/* Collections the server refuses to employees (mirrors ADMIN_READ in the
 * backend's crmPolicy.ts). Not requesting them avoids pointless 403s. */
const EMPLOYEE_BLOCKED = new Set([
  'payments', 'receipts', 'banking', 'expenses', 'vendors', 'approvals', 'reports', 'owners',
  'expense_categories', 'sms_logs', 'sms_settings', 'system_health', 'parties', 'ledger_heads',
  'income_categories', 'refunds', 'claims', 'subscriptions', 'credit_notes', 'marketing_spend',
  'meta_campaigns', 'meta_spend', 'owner_vouchers', 'whatsapp_journeys', 'whatsapp_chats',
  'whatsapp_rules', 'activity_log', 'customer_registrations', 'customers', 'special_submissions',
  'link_events', 'feedback', 'waitlist',
])
let apiRole = ''
/** Auth tells the API layer who is logged in (only used to skip refused requests). */
export const setApiRole = (role) => { apiRole = String(role || '') }
const BASE = typeof window !== 'undefined' ? window.location.origin : ''
// Every call carries the login session token — that is what the server checks.
const headers = () => ({ 'Content-Type': 'application/json', ...authHeaders() })
const url = (col, qs) => `${BASE}/api/crm/${col}${qs ? `?${qs}` : ''}`

async function handle(res) {
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) {
    // Session expired or missing: back to the login screen.
    clearToken()
    try { window.dispatchEvent(new Event('crm:unauthorized')) } catch { /* ignore */ }
  }
  if (!res.ok || !data.ok) throw new Error(data.error || 'Could not reach the server.')
  return data
}

/* Sales Portal shift (start / beat / end / wrap). The server sets every time. */
export async function apiWork(op, data = {}) {
  return handle(await fetch(`${BASE}/api/crm/work`, { method: 'POST', headers: headers(), body: JSON.stringify({ op, ...data }) }))
}

/* Dictation: send a recording, get the text back (server calls Gemini). */
export async function apiTranscribe(blob, lang) {
  return handle(await fetch(`${BASE}/api/crm/transcribe?lang=${encodeURIComponent(lang)}`, {
    method: 'POST', headers: { 'Content-Type': (blob.type || 'audio/webm').split(';')[0], ...authHeaders() }, body: blob,
  }))
}

/* Attendance Portal — apna alag ek login (CRM accounts se alag). Check-in /
 * check-out ka time aur salary cut SERVER lagata hai. */
const PORTAL_KEY = 'first-owner-portal-token'
export const portalToken = () => { try { return localStorage.getItem(PORTAL_KEY) || '' } catch { return '' } }
export const clearPortal = () => { try { localStorage.removeItem(PORTAL_KEY) } catch { /* ignore */ } }
const portalHeaders = () => ({ 'Content-Type': 'application/json', 'x-portal-token': portalToken() })

export async function portalLogin(username, password) {
  const d = await handle(await fetch(`${BASE}/api/crm/punch`, { method: 'POST', headers: portalHeaders(), body: JSON.stringify({ op: 'login', username, password }) }))
  try { localStorage.setItem(PORTAL_KEY, d.token) } catch { /* ignore */ }
}
export async function portalGet(userId, month) {
  const qs = new URLSearchParams({ userId: userId || '', month: month || '' })
  return handle(await fetch(`${BASE}/api/crm/punch?${qs}`, { headers: portalHeaders(), cache: 'no-store' }))
}
export async function portalPunch(op, userId) {
  const d = await handle(await fetch(`${BASE}/api/crm/punch`, { method: 'POST', headers: portalHeaders(), body: JSON.stringify({ op, userId }) }))
  return d.row
}

export async function apiList(col, filter) {
  // Not logged in, or a collection this role may not read → nothing to ask for.
  if (!getToken() || (apiRole === 'employee' && EMPLOYEE_BLOCKED.has(col))) return []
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
  // Failures throw: pages show the error toast instead of a fake "Saved".
  const d = await handle(await fetch(url(col), { method: 'POST', headers: headers(), body: JSON.stringify({ data }) }))
  return d.row
}

export async function apiUpdate(col, id, data) {
  const d = await handle(await fetch(url(col), { method: 'PATCH', headers: headers(), body: JSON.stringify({ id, data }) }))
  return d.row
}

export async function apiDelete(col, id) {
  await handle(await fetch(url(col, `id=${encodeURIComponent(id)}`), { method: 'DELETE', headers: headers() }))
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

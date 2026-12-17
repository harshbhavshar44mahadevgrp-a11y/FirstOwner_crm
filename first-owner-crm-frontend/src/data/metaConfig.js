/* ============================================================
   Meta account config — SERVER-BACKED (/api/crm/meta).
   Pehle ye sirf localStorage me tha, jisse har browser me alag data dikhta
   tha aur token browser me plain padha rehta tha. Ab account server par
   rehta hai (token encrypted), aur localStorage sirf ek cache hai taaki
   page turant khule.
   ============================================================ */
import { AD_ACCOUNT, CONNECTED } from './metaAds'
import { authHeaders } from '../lib/session'

const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || ''
// Getter: the login session is read at call time (the server needs it since 8 Dec)
const h = () => ({ 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() })
const URL_ = `${BASE}/api/crm/meta`

const ACC_KEY = 'first-owner-meta-account-v2'
const PAGES_KEY = 'first-owner-meta-pages-v2'

export const defaultAccount = {
  businessName: AD_ACCOUNT.name,
  adAccountId: AD_ACCOUNT.id,
  accessToken: '',
  hasToken: true,
  appId: '',
  pageId: '',
  currency: AD_ACCOUNT.currency,
  timezone: AD_ACCOUNT.timezone,
  balance: AD_ACCOUNT.balance,
  spendCap: AD_ACCOUNT.spendCap,
  creditLine: AD_ACCOUNT.creditLine,
  spentThisMonth: AD_ACCOUNT.spentThisMonth,
  connected: true,       // true once real creds are saved on the server
  verified: true,        // true only after a real Graph API token check
  verifiedName: 'Harsh Bhavsar',
  verifiedId: '122116752885394621',
}

/* ---- local cache (instant first paint, server is the source of truth) ---- */
export function loadAccount() {
  try {
    const s = localStorage.getItem(ACC_KEY)
    if (s) return { ...defaultAccount, ...JSON.parse(s) }
  } catch { /* ignore */ }
  return { ...defaultAccount }
}

export function saveAccount(a) {
  // The token is never cached — the server holds it.
  try { localStorage.setItem(ACC_KEY, JSON.stringify({ ...a, accessToken: '' })) } catch { /* ignore */ }
}

export function loadPages() {
  try {
    const s = localStorage.getItem(PAGES_KEY)
    if (s) return JSON.parse(s)
  } catch { /* ignore */ }
  return CONNECTED
}

export function savePages(p) {
  try { localStorage.setItem(PAGES_KEY, JSON.stringify(p)) } catch { /* ignore */ }
}

/* ---- server calls ---- */
async function handle(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Could not reach the server.')
  return data
}

// Saved account from the server (token never comes back — only `hasToken`).
export async function fetchAccount() {
  const d = await handle(await fetch(URL_, { headers: h(), cache: 'no-store' }))
  return { ...defaultAccount, ...d.account }
}

export async function saveAccountToServer(account) {
  const d = await handle(await fetch(URL_, {
    method: 'POST', headers: h(), body: JSON.stringify({ op: 'save', account }),
  }))
  return { ...defaultAccount, ...d.account }
}

// Live token check. Runs on the SERVER, so Meta's CORS block no longer applies.
export async function verifyTokenOnServer(accessToken) {
  const d = await handle(await fetch(URL_, {
    method: 'POST', headers: h(), body: JSON.stringify({ op: 'verify', accessToken: accessToken || undefined }),
  }))
  return { ...defaultAccount, ...d.account }
}

export async function disconnectOnServer() {
  const d = await handle(await fetch(URL_, {
    method: 'POST', headers: h(), body: JSON.stringify({ op: 'disconnect' }),
  }))
  return { ...defaultAccount, ...d.account }
}

// Live Graph data: 'insights' | 'campaigns' | 'pages' | 'audiences' | 'posts'.
// Returns null when the account isn't connected, so callers keep their
// existing placeholder data instead of showing an empty screen.
export async function fetchMetaResource(resource) {
  try {
    const d = await handle(await fetch(`${URL_}?resource=${resource}`, { headers: h(), cache: 'no-store' }))
    if (!d.connected) { lastMetaError = d.error || 'Meta account not connected'; return null }
    lastMetaError = ''
    return d[resource] ?? d.stats ?? null
  } catch (e) {
    lastMetaError = e?.message || 'No data received from Meta'
    return null
  }
}

// Last Graph failure, so the UI can say *why* instead of showing an empty page.
export let lastMetaError = ''
export const getMetaError = () => lastMetaError

// Lead-form submissions for one campaign. Throws with Meta's own message.
export async function fetchCampaignLeads(campaignId) {
  const d = await handle(await fetch(`${URL_}?resource=leads&campaign=${encodeURIComponent(campaignId)}`, { headers: h(), cache: 'no-store' }))
  return { leads: d.leads || [], note: d.note || '' }
}

/* Meta Graph API version (kept for reference / links) */
export const GRAPH_API = 'https://graph.facebook.com/v21.0'

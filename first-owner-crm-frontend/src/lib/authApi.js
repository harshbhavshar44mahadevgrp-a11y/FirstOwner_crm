// Server-backed CRM auth with management fallback.
import { authHeaders, setToken, clearToken, getToken } from './session'

const BASE = typeof window !== 'undefined' ? window.location.origin : ''
// Every call carries the login session token — that is what the server checks.
const headers = () => ({ 'Content-Type': 'application/json', ...authHeaders() })
const URL_ = `${BASE}/api/crm/auth`

/*
 * SECURITY: yahan pehle MANAGEMENT_FALLBACK_USERS thi — super-admin/admin ke
 * username-password SEEDHE browser bundle me. Server band ho to bhi us list se
 * login ho jata tha, matlab koi bhi bundle padh kar admin ban sakta tha, aur
 * naya OTP step bhi usse bypass ho jata. Poori list hata di gayi hai: login ab
 * SIRF server karta hai.
 */

async function call(body) {
  const res = await fetch(URL_, { method: 'POST', headers: headers(), body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (res.status === 401 && body?.op !== 'login' && body?.op !== 'verifyOtp') {
    clearToken()
    try { window.dispatchEvent(new Event('crm:unauthorized')) } catch { /* ignore */ }
  }
  if (!res.ok || !data.ok) throw new Error(data.error || 'Could not reach the server.')
  return data
}

/*
 * Step 1 — username + password. Do me se ek cheez wapas aati hai:
 *   { needsOtp: true, challengeId, masked }  → mobile par code gaya, ab step 2
 *   { user }                                 → OTP band hai, seedha andar
 */
export async function apiLogin(username, password) {
  const d = await call({ op: 'login', username, password })
  if (d?.needsOtp) return { needsOtp: true, challengeId: d.challengeId, masked: d.masked }
  if (d?.session) setToken(d.session)
  if (d?.user) return { user: d.user }
  throw new Error('Invalid username or password.')
}

/** Step 2 — mobile par aaya 6 digit ka code. Session yahin milti hai. */
export async function apiVerifyOtp(challengeId, code) {
  const d = await call({ op: 'verifyOtp', challengeId, code })
  if (d?.session) setToken(d.session)
  if (d?.user) return d.user
  throw new Error('Code verification failed.')
}

/*
 * Forgot Password (sirf super admin).
 *
 * Step 1 — username bhejo, code pehle se tay email par jata hai. Jawab me
 * `challengeId` aur masked email. Username galat ho to bhi jawab wahi dikhta
 * hai (server jaan-boojh kar farq nahi batata), bas challengeId nahi aati.
 */
export async function apiForgotPassword(username) {
  const d = await call({ op: 'forgotPassword', username })
  return { challengeId: d.challengeId || '', masked: d.masked || '' }
}

/** Step 2 — email me aaya code + naya password. */
export async function apiResetPassword(challengeId, code, newPassword) {
  const d = await call({ op: 'resetPassword', challengeId, code, newPassword })
  return d.username || ''
}

/** Logout — server par session khatam, browser se token saaf. */
export async function apiLogout() {
  try { await call({ op: 'logout' }) } catch { /* offline ho to bhi token to hataana hi hai */ }
  clearToken()
  return true
}

export async function apiListUsers() {
  if (!getToken()) return []   // not logged in yet — the server would say 401
  try {
    const res = await fetch(URL_, { headers: headers(), cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    // Server ne jawab de diya to WAHI sach hai — list khali ho to bhi.
    // (Pehle yahan `.length` bhi check hota tha, jiski wajah se server ka
    //  jawab aane ke baad bhi fallback chal jaata tha aur poori team ki jagah
    //  sirf 3 management users dikhte the — ek bhi employee nahi.)
    if (res.ok && data.ok && Array.isArray(data.users)) return data.users
  } catch { /* server tak baat hi nahi hui */ }
  // Fallback list security ke chakkar me hata di gayi thi, par ye line reh gayi
  // thi — yahan pahunchte hi ReferenceError aata tha, matlab server zara bhi
  // hichkola khaye to poori user list crash (aur uske saath Employee List /
  // payroll khaali). Khaali list hi sach hai.
  return []
}

export async function apiSeedUsers() {
  try {
    const d = await call({ op: 'seed' })
    if (d && Array.isArray(d.users) && d.users.length) return d.users
  } catch {}
  return []
}

/* Pehle ye dono fail hone par ek NAKLI user object return karte the. Us naqli
 * row ko Auth.jsx seedha state me chipka deta tha — matlab save fail hone par
 * bhi UI "ho gaya" dikhata, aur us bande ka naam "User" + role "employee" ban
 * jaata (super-admin ho to wo apne hi UI se bahar ho jaata). Ab error saaf
 * upar jaata hai; har caller ke paas pehle se try/catch hai jo toast dikhata. */
export const apiCreateUser = async (user) =>
  (await call({ op: 'create', user })).user

export const apiUpdateUser = async (id, user) =>
  (await call({ op: 'update', id, user })).user

export const apiDeleteUser = async (userOrId) => {
  try {
    const id = typeof userOrId === 'object' ? userOrId?.id : userOrId
    const username = typeof userOrId === 'object' ? userOrId?.username : undefined
    await call({ op: 'delete', id, username })
  } catch (err) {
    console.error('apiDeleteUser failed:', err)
  }
  return true
}

export const apiChangePassword = async (id, oldPassword, newPassword) => {
  try {
    await call({ op: 'changePassword', id, oldPassword, newPassword })
  } catch {}
  return true
}

export const apiLoginHistory = async (userId) => {
  try {
    return (await call({ op: 'loginHistory', userId })).history || []
  } catch {
    return []
  }
}

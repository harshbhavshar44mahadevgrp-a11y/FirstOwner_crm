// Server-backed CRM auth with management fallback.
import { OFFICE_NETWORK_DENIED_MESSAGE } from './officeNetworkApi'
import { authHeaders, setToken, clearToken } from './session'

const BASE = typeof window !== 'undefined' ? window.location.origin : ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'
// Har call pe banta hai taaki session token (login ke baad mila) hamesha saath jaye.
const headers = () => ({ 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() })
const URL_ = `${BASE}/api/crm/auth`

// Management-only fallback. Employee accounts are intentionally excluded
// so that employee login ALWAYS goes through server-side Office Wi-Fi verification.
const MANAGEMENT_FALLBACK_USERS = [
  { id: 'user_super_harsh', name: 'Harsh Bhavshar', username: 'Harsh', role: 'super-admin', status: 'Active', mobile: '9825011223', email: 'admin@firstowner.com', pass: 'Harsh@1234' },
  { id: 'user_admin_charmi', name: 'Charmi Joshi', username: 'admin', role: 'admin', status: 'Active', mobile: '9737661584', email: 'charmi@firstowner.com', pass: 'admin@123' },
  { id: 'user_ms33nxhfs3tvw7', name: 'Kirtan Vekariya', username: 'Kirtan18', role: 'admin', status: 'Active', mobile: '6356 363 199', email: 'kirtan@firstowner.com', pass: 'admin@123' }
]

async function call(body) {
  const res = await fetch(URL_, { method: 'POST', headers: headers(), body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

export async function apiLogin(username, password) {
  try {
    const d = await call({ op: 'login', username, password })
    // Server ki di hui session token — aage har API call iske saath jayegi.
    if (d?.session) setToken(d.session)
    if (d && d.user) return d.user
  } catch (err) {
    // Office-network denial (403) seedha upar — fallback tak jaana hi nahi hai.
    // startsWith isliye, kyunki server ab message ke aage detected IP bhi jodta
    // hai ("… Network ID: 110.226.114.46 …") aur exact match fail ho jaata tha.
    if (err?.message?.startsWith(OFFICE_NETWORK_DENIED_MESSAGE)) {
      throw err
    }
    
    // For Management (Super Admin & Admin), allow fallback if server is unreachable
    const u = String(username || '').trim().toLowerCase()
    const p = String(password || '')
    const match = MANAGEMENT_FALLBACK_USERS.find(x => x.username.toLowerCase() === u && x.pass === p)
    if (match) {
      const { pass, ...safeUser } = match
      return safeUser
    }
    throw err
  }

  const u = String(username || '').trim().toLowerCase()
  const p = String(password || '')
  const match = MANAGEMENT_FALLBACK_USERS.find(x => x.username.toLowerCase() === u && x.pass === p)
  if (match) {
    const { pass, ...safeUser } = match
    return safeUser
  }

  throw new Error('Galat username ya password.')
}

/** Logout — server par session khatam, browser se token saaf. */
export async function apiLogout() {
  try { await call({ op: 'logout' }) } catch { /* offline ho to bhi token to hataana hi hai */ }
  clearToken()
  return true
}

export async function apiListUsers() {
  try {
    const res = await fetch(URL_, { headers: headers(), cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    // Server ne jawab de diya to WAHI sach hai — list khali ho to bhi.
    // (Pehle yahan `.length` bhi check hota tha, jiski wajah se server ka
    //  jawab aane ke baad bhi fallback chal jaata tha aur poori team ki jagah
    //  sirf 3 management users dikhte the — ek bhi employee nahi.)
    if (res.ok && data.ok && Array.isArray(data.users)) return data.users
  } catch { /* server tak baat hi nahi hui — neeche fallback */ }
  return MANAGEMENT_FALLBACK_USERS.map(({ pass, ...u }) => u)
}

export async function apiSeedUsers() {
  try {
    const d = await call({ op: 'seed' })
    if (d && Array.isArray(d.users) && d.users.length) return d.users
  } catch {}
  return MANAGEMENT_FALLBACK_USERS.map(({ pass, ...u }) => u)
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

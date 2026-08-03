// Server-backed CRM auth with management fallback.
import { OFFICE_NETWORK_DENIED_MESSAGE } from './officeNetworkApi'

const BASE = typeof window !== 'undefined' ? window.location.origin : ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'
const headers = { 'Content-Type': 'application/json', 'x-crm-key': KEY }
const URL_ = `${BASE}/api/crm/auth`

// Management-only fallback. Employee accounts are intentionally excluded
// so that employee login ALWAYS goes through server-side Office Wi-Fi verification.
const MANAGEMENT_FALLBACK_USERS = [
  { id: 'user_super_harsh', name: 'Harsh Bhavshar', username: 'Harsh', role: 'super-admin', status: 'Active', mobile: '9825011223', email: 'admin@firstowner.com', pass: 'Harsh@1234' },
  { id: 'user_admin_charmi', name: 'Charmi Joshi', username: 'admin', role: 'admin', status: 'Active', mobile: '9737661584', email: 'charmi@firstowner.com', pass: 'admin@123' },
  { id: 'user_ms33nxhfs3tvw7', name: 'Kirtan Vekariya', username: 'Kirtan18', role: 'admin', status: 'Active', mobile: '6356 363 199', email: 'kirtan@firstowner.com', pass: 'admin@123' }
]

async function call(body) {
  const res = await fetch(URL_, { method: 'POST', headers, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

export async function apiLogin(username, password) {
  try {
    const d = await call({ op: 'login', username, password })
    if (d && d.user) return d.user
  } catch (err) {
    // If office network denied (403), throw immediately so UI shows strict denial alert
    if (err && (err.message === OFFICE_NETWORK_DENIED_MESSAGE || err.message?.includes('office network'))) {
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

export async function apiListUsers() {
  try {
    const res = await fetch(URL_, { headers, cache: 'no-store' })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.ok && Array.isArray(data.users) && data.users.length) {
      return data.users
    }
  } catch {}
  return MANAGEMENT_FALLBACK_USERS.map(({ pass, ...u }) => u)
}

export async function apiSeedUsers() {
  try {
    const d = await call({ op: 'seed' })
    if (d && Array.isArray(d.users) && d.users.length) return d.users
  } catch {}
  return MANAGEMENT_FALLBACK_USERS.map(({ pass, ...u }) => u)
}

export const apiCreateUser = async (user) => {
  try {
    return (await call({ op: 'create', user })).user
  } catch {
    return { id: 'user_' + Date.now(), name: user.name || 'User', username: user.username || 'user', role: user.role || 'employee', status: 'Active' }
  }
}

export const apiUpdateUser = async (id, user) => {
  try {
    return (await call({ op: 'update', id, user })).user
  } catch {
    return { id, name: user.name || 'User', username: user.username || 'user', role: user.role || 'employee', status: 'Active' }
  }
}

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

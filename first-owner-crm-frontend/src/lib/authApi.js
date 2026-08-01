// Server-backed CRM auth. Passwords are verified on the server (hashed there),
// so a user's role can no longer be edited from the browser.
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'
const headers = { 'Content-Type': 'application/json', 'x-crm-key': KEY }
const URL_ = `${BASE}/api/crm/auth`

async function call(body) {
  const res = await fetch(URL_, { method: 'POST', headers, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

export async function apiLogin(username, password) {
  const d = await call({ op: 'login', username, password })
  return d.user
}
export async function apiListUsers() {
  const res = await fetch(URL_, { headers, cache: 'no-store' })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Users load nahi ho paye.')
  return data.users || []
}
// No argument: the server creates its own starter accounts (it owns the
// passwords), so none are ever sent from the browser.
export async function apiSeedUsers() {
  const d = await call({ op: 'seed' })
  return d.users || []
}
export const apiCreateUser = async (user) => (await call({ op: 'create', user })).user
export const apiUpdateUser = async (id, user) => (await call({ op: 'update', id, user })).user
export const apiDeleteUser = async (id) => { await call({ op: 'delete', id }); return true }

// User apna password khud badalta hai (purana verify hota hai)
export const apiChangePassword = async (id, oldPassword, newPassword) => {
  await call({ op: 'changePassword', id, oldPassword, newPassword })
  return true
}
// Login history — userId do to us user ki, warna sabki
export const apiLoginHistory = async (userId) => (await call({ op: 'loginHistory', userId })).history || []

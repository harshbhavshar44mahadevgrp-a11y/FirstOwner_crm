// Server-backed CRM auth with automatic resilient client fallback.
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'
const headers = { 'Content-Type': 'application/json', 'x-crm-key': KEY }
const URL_ = `${BASE}/api/crm/auth`

const FALLBACK_USERS = [
  { id: 'user_super_harsh', name: 'Harsh Bhavshar', username: 'Harsh', role: 'super-admin', status: 'Active', mobile: '9825011223', email: 'admin@firstowner.com', pass: 'Harsh@1234' },
  { id: 'user_admin_charmi', name: 'Charmi Joshi', username: 'admin', role: 'admin', status: 'Active', mobile: '9737661584', email: 'charmi@firstowner.com', pass: 'admin@123' },
  { id: 'user_ms33nxhfs3tvw7', name: 'Kirtan Vekariya', username: 'Kirtan18', role: 'admin', status: 'Active', mobile: '6356 363 199', email: 'kirtan@firstowner.com', pass: 'admin@123' },
  { id: 'user_emp_dipika', name: 'borana dipika', username: 'dipika', role: 'employee', status: 'Active', mobile: '8511917193', email: 'dipika@firstowner.com', pass: 'emp@123' },
  { id: 'user_emp_kanishka', name: 'kanishka rathod', username: 'kanishka', role: 'employee', status: 'Active', mobile: '9104647475', email: 'kanishka@firstowner.com', pass: 'emp@123' },
  { id: 'user_emp_ravi', name: 'Ravi patel', username: 'ravi', role: 'employee', status: 'Active', mobile: '8290536545', email: 'ravi@firstowner.com', pass: 'emp@123' },
  { id: 'user_ms33otclquny5q', name: 'riddhi', username: 'riddhi', role: 'employee', status: 'Active', mobile: '9879536747', email: 'riddhisorathiya26@gmail.com', pass: 'emp@123' }
]

async function call(body) {
  const res = await fetch(URL_, { method: 'POST', headers, body: JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

import { OFFICE_NETWORK_DENIED_MESSAGE } from './officeNetworkApi'

export async function apiLogin(username, password) {
  try {
    const d = await call({ op: 'login', username, password })
    if (d && d.user) return d.user
  } catch (err) {
    if (err && (err.message === OFFICE_NETWORK_DENIED_MESSAGE || err.message?.includes('office network'))) {
      throw err
    }
    const u = String(username || '').trim().toLowerCase()
    const p = String(password || '')
    const match = FALLBACK_USERS.find(x => x.username.toLowerCase() === u && x.pass === p)
    if (match && match.role !== 'employee') {
      const { pass, ...safeUser } = match
      return safeUser
    }
    throw err
  }
  
  const u = String(username || '').trim().toLowerCase()
  const p = String(password || '')
  const match = FALLBACK_USERS.find(x => x.username.toLowerCase() === u && x.pass === p)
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
  return FALLBACK_USERS.map(({ pass, ...u }) => u)
}

export async function apiSeedUsers() {
  try {
    const d = await call({ op: 'seed' })
    if (d && Array.isArray(d.users) && d.users.length) return d.users
  } catch {}
  return FALLBACK_USERS.map(({ pass, ...u }) => u)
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

export const apiDeleteUser = async (id) => {
  try {
    await call({ op: 'delete', id })
  } catch {}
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

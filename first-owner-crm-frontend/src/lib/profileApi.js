import { authHeaders } from './session'
// ─────────────────────────────────────────────────────────────────────────────
// profileApi.js — team-member "Website Profile" bridge to the main First Owner website
// (/api/crm-profile), same server-backed pattern as blogApi.js.
//
// An employee fills their public profile here; it is stored on the SERVER as
// "pending" so a super-admin (on any machine) can approve it. Once approved it
// goes live at /team/<slug> on the website — the link the member can share on
// Instagram/LinkedIn.
// ─────────────────────────────────────────────────────────────────────────────
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || ''

const url = (path) => `${BASE}/api/crm-profile${path}`

async function call(body) {
  const res = await fetch(url(''), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server error — thodi der baad try karo.')
  return data
}

// Employee saves/updates their profile → always goes back to "pending".
export async function saveProfile(profile, author) {
  const d = await call({ op: 'save', profile, author })
  return d.profile
}

// Super-admin decisions.
export async function approveProfile(id, reviewedBy) {
  const d = await call({ op: 'approve', id, reviewedBy })
  return d.profile
}
export async function rejectProfile(id, reviewedBy, note) {
  const d = await call({ op: 'reject', id, reviewedBy, note })
  return d.profile
}
export async function deleteProfile(id) {
  await call({ op: 'delete', id })
  return true
}

// List profiles. Pass { status } and/or { authorId } to scope the list.
export async function listProfiles({ status, authorId } = {}) {
  const qs = new URLSearchParams()
  if (status) qs.set('status', status)
  if (authorId !== undefined && authorId !== null && authorId !== '') qs.set('authorId', String(authorId))
  const res = await fetch(url(qs.toString() ? `?${qs}` : ''), {
    headers: { 'x-crm-key': KEY, ...authHeaders() },
    cache: 'no-store',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Profiles load nahi ho paye.')
  return data.profiles || []
}

// Photo upload — reuses the website's public upload endpoint; returns /uploads/<file>.
export async function uploadPhoto(file) {
  const fd = new FormData()
  fd.append('file', file)
  const res = await fetch(`${BASE}/api/upload`, { method: 'POST', body: fd })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok || !data.urls?.[0]) throw new Error(data.error || 'Photo upload nahi ho payi.')
  return data.urls[0]
}

// Public URL of an approved profile on the website.
export const profileLiveUrl = (slug) => `${BASE}/team/${slug}`
// Absolute src for a stored photo path (/uploads/... lives on the website).
export const photoSrc = (p) => (!p ? '' : /^https?:\/\//i.test(p) ? p : `${BASE}${p}`)

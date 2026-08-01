// ─────────────────────────────────────────────────────────────────────────────
// blogApi.js — the CRM's only server-backed feature.
// Talks to the main First Owner website (/api/crm-blog) so that a blog written here by
// an employee is stored on the SERVER, where a super-admin on a different
// machine can see and approve it. Everything else in this CRM is local-only.
// ─────────────────────────────────────────────────────────────────────────────
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || ''

const url = (path) => `${BASE}/api/crm-blog${path}`

async function call(body) {
  const res = await fetch(url(''), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-crm-key': KEY },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server error — thodi der baad try karo.')
  return data
}

// AI writes a full blog article (nothing is saved yet — employee reviews first).
export async function aiWriteBlog(topic, category) {
  const d = await call({ op: 'ai', topic, category: category || undefined })
  return d.post
}

// Employee submits the reviewed article → lands as "pending" for approval.
export async function submitBlog(post, author) {
  const d = await call({ op: 'submit', post, author })
  return d.post
}

// Employee edits their own still-pending post.
export async function updateBlog(id, post) {
  const d = await call({ op: 'update', id, post })
  return d.post
}

// Super-admin decisions.
export async function approveBlog(id, reviewedBy) {
  const d = await call({ op: 'approve', id, reviewedBy })
  return d.post
}
export async function rejectBlog(id, reviewedBy, note) {
  const d = await call({ op: 'reject', id, reviewedBy, note })
  return d.post
}
export async function deleteBlog(id) {
  await call({ op: 'delete', id })
  return true
}

// List posts. Pass { status } and/or { authorId } to scope the list.
export async function listBlogs({ status, authorId } = {}) {
  const qs = new URLSearchParams()
  if (status) qs.set('status', status)
  if (authorId !== undefined && authorId !== null && authorId !== '') qs.set('authorId', String(authorId))
  const res = await fetch(url(qs.toString() ? `?${qs}` : ''), {
    headers: { 'x-crm-key': KEY },
    cache: 'no-store',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Blogs load nahi ho paye.')
  return data.posts || []
}

// Public URL of an approved post on the website.
export const blogLiveUrl = (slug) => `${BASE}/blog/${slug}`

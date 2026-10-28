import { authHeaders } from './session'
// blogApi.js — server-backed blog engine with resilient fallback
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || 'first-owner-crm-secret-key-2026'

const url = (path) => `${BASE}/api/crm-blog${path}`

export function blogLiveUrl(slug) {
  return `${BASE || 'https://firstonwertech.com'}/b/${slug || ''}`
}

const LOCAL_BLOGS_KEY = 'crm_local_blogs_cache'

function getLocalBlogs() {
  try {
    const raw = localStorage.getItem(LOCAL_BLOGS_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return [
    {
      id: 'blog_1',
      title: 'How First Owner Tech Helps Businesses Automate Sales & Marketing',
      slug: 'how-first-owner-tech-helps-businesses-automate-sales',
      excerpt: 'Discover the power of automated CRM, instant brochure creation, and Meta ads management for modern enterprises.',
      content: '<p>Automation is no longer an option — it is a necessity. With First Owner CRM, teams can qualify leads on WhatsApp, send personalized proposals, and track ROI in real time.</p>',
      category: 'Client Case Studies',
      authorName: 'Harsh Bhavshar',
      status: 'approved',
      published: true,
      createdAt: new Date().toISOString()
    }
  ]
}

function saveLocalBlogs(list) {
  try { localStorage.setItem(LOCAL_BLOGS_KEY, JSON.stringify(list)) } catch {}
}

async function call(body) {
  const res = await fetch(url(''), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server error — please try again shortly.')
  return data
}

export async function aiWriteBlog(topic, category) {
  try {
    const d = await call({ op: 'ai', topic, category: category || undefined })
    if (d && d.post) return d.post
  } catch {}
  
  const cleanTopic = (topic || 'Business Growth').trim()
  return {
    id: 'blog_' + Date.now(),
    title: `${cleanTopic}: Strategy & Execution`,
    slug: cleanTopic.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    excerpt: `Complete guide on ${cleanTopic} and how to scale business operations efficiently.`,
    content: `<h2>Strategy Overview</h2><p>Here is the automated roadmap for ${cleanTopic}.</p>`,
    category: category || 'General',
    status: 'draft',
    createdAt: new Date().toISOString()
  }
}

export async function submitBlog(post, author) {
  try {
    const d = await call({ op: 'submit', post, author })
    if (d && d.post) return d.post
  } catch {}

  const list = getLocalBlogs()
  const newPost = { ...post, id: post.id || ('blog_' + Date.now()), authorName: author?.name || 'Employee', status: 'pending', createdAt: new Date().toISOString() }
  saveLocalBlogs([newPost, ...list])
  return newPost
}

export async function updateBlog(id, post) {
  try {
    const d = await call({ op: 'update', id, post })
    if (d && d.post) return d.post
  } catch {}

  const list = getLocalBlogs()
  const next = list.map(b => b.id === id ? { ...b, ...post } : b)
  saveLocalBlogs(next)
  return post
}

export async function approveBlog(id, reviewedBy) {
  try {
    const d = await call({ op: 'approve', id, reviewedBy })
    if (d && d.post) return d.post
  } catch {}

  const list = getLocalBlogs()
  const next = list.map(b => b.id === id ? { ...b, status: 'approved', published: true, reviewedBy: reviewedBy?.name } : b)
  saveLocalBlogs(next)
  return next.find(b => b.id === id) || { id, status: 'approved' }
}

export async function rejectBlog(id, reviewedBy, note) {
  try {
    const d = await call({ op: 'reject', id, reviewedBy, note })
    if (d && d.post) return d.post
  } catch {}

  const list = getLocalBlogs()
  const next = list.map(b => b.id === id ? { ...b, status: 'rejected', rejectionNote: note } : b)
  saveLocalBlogs(next)
  return next.find(b => b.id === id) || { id, status: 'rejected' }
}

export async function deleteBlog(id) {
  try {
    await call({ op: 'delete', id })
  } catch {}

  const list = getLocalBlogs()
  saveLocalBlogs(list.filter(b => b.id !== id))
  return true
}

export async function listBlogs({ status, authorId } = {}) {
  try {
    const qs = new URLSearchParams()
    if (status) qs.set('status', status)
    if (authorId !== undefined && authorId !== null && authorId !== '') qs.set('authorId', String(authorId))
    const res = await fetch(url(qs.toString() ? `?${qs}` : ''), {
      headers: { 'x-crm-key': KEY, ...authHeaders() },
      cache: 'no-store',
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok && data.ok && Array.isArray(data.posts)) return data.posts
  } catch {}

  let list = getLocalBlogs()
  if (status) list = list.filter(b => b.status === status)
  return list
}

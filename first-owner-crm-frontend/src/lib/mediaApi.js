import { authHeaders } from './session'
// ─────────────────────────────────────────────────────────────────────────────
// mediaApi.js — CRM Media Library bridge (/api/crm/media).
//
// Photos/videos SERVER par rehte hain, browser me nahi. Isliye ek computer se
// upload kiya hua creative doosre computer par bhi turant dikhta hai — Meta Ads
// ke "Ad Creative" me yahi library open hoti hai.
// ─────────────────────────────────────────────────────────────────────────────
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || ''
const URL_ = `${BASE}/api/crm/media`

async function handle(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'Server se baat nahi ho payi.')
  return data
}

// Library list. kind: 'image' | 'video' | undefined (sab), q: naam se search.
export async function listMedia({ kind, q } = {}) {
  const qs = new URLSearchParams()
  if (kind) qs.set('kind', kind)
  if (q) qs.set('q', q)
  const d = await handle(await fetch(qs.toString() ? `${URL_}?${qs}` : URL_, {
    headers: { 'x-crm-key': KEY, ...authHeaders() },
    cache: 'no-store',
  }))
  return d.media || []
}

/*
 * Upload. XMLHttpRequest isliye — fetch() upload progress nahi deta, aur 100 MB
 * ka video bina progress bar ke hang jaisa lagta hai.
 * Resolve: { media: [...], errors: [...] } — kuch files fail hui to bhi baaki
 * upload ho jati hain.
 */
export function uploadMedia(files, { uploadedBy = '', folder = '', onProgress } = {}) {
  const list = Array.from(files || [])
  if (!list.length) return Promise.resolve({ media: [], errors: [] })

  return new Promise((resolve, reject) => {
    const fd = new FormData()
    list.forEach((f) => fd.append('file', f))
    if (uploadedBy) fd.append('uploadedBy', uploadedBy)
    if (folder) fd.append('folder', folder)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', URL_)
    xhr.setRequestHeader('x-crm-key', KEY)
    // Session token yahan bhi — XHR fetch ke headers use nahi karta.
    Object.entries(authHeaders()).forEach(([k, v]) => xhr.setRequestHeader(k, v))
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      let d = {}
      try { d = JSON.parse(xhr.responseText) } catch { /* server ne HTML bheja */ }
      if (xhr.status >= 200 && xhr.status < 300 && d.ok) resolve({ media: d.media || [], errors: d.errors || [] })
      else reject(new Error(d.error || `Upload nahi ho paya (${xhr.status || 'network'})`))
    }
    xhr.onerror = () => reject(new Error('Server se connect nahi ho paya.'))
    xhr.onabort = () => reject(new Error('Upload cancel ho gaya.'))
    xhr.send(fd)
  })
}

export async function deleteMedia(id) {
  await handle(await fetch(`${URL_}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-crm-key': KEY, ...authHeaders() },
  }))
  return true
}

export async function renameMedia(id, name, folder) {
  const d = await handle(await fetch(URL_, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() },
    body: JSON.stringify({ id, name, folder }),
  }))
  return d.item
}

// Stored path (/api/crm/media/file/x.jpg) ko browser ke liye poora URL banao.
export const mediaSrc = (u) => (!u ? '' : /^https?:\/\//i.test(u) ? u : `${BASE}${u}`)

export function prettySize(bytes) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`
}

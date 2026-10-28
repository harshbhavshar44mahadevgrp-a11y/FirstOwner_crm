import { authHeaders } from './session'

// brochureAi.js — employee ki likhi hui details se poora brochure form bharwana.
const BASE = import.meta.env.VITE_API_BASE || ''
const KEY = import.meta.env.VITE_CRM_API_KEY || ''

export async function buildBrochureWithAI(text, packages) {
  const res = await fetch(`${BASE}/api/crm/brochure-ai`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-crm-key': KEY, ...authHeaders() },
    body: JSON.stringify({ text, packages }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.ok) throw new Error(data.error || 'AI could not generate the brochure.')
  return data.form
}
